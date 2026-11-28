const solicitudesRepository = require('../repositories/solicitudes.repository');
const { ErrorNegocio } = require('./auth.service');

const ESTADOS = ['PENDIENTE', 'CONFIRMADA', 'ENVIADA', 'ENTREGADA', 'CANCELADA'];

// Estados a los que se puede pasar desde cada estado. ENTREGADA y CANCELADA son finales.
const TRANSICIONES = {
  PENDIENTE: ['CONFIRMADA', 'CANCELADA'],
  CONFIRMADA: ['ENVIADA', 'CANCELADA'],
  ENVIADA: ['ENTREGADA'],
  ENTREGADA: [],
  CANCELADA: []
};

const MAX_ITEMS = 50;
const MAX_CANTIDAD = 1000;

function parsearId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorNegocio(400, 'El id debe ser un entero positivo');
  }
  return id;
}

function validarEstado(valor) {
  const estado = String(valor || '').trim().toUpperCase();
  if (!ESTADOS.includes(estado)) {
    throw new ErrorNegocio(400, `El estado debe ser uno de: ${ESTADOS.join(', ')}`);
  }
  return estado;
}

function validarEntero(valor, mensaje) {
  const n = typeof valor === 'string' && /^\d+$/.test(valor.trim()) ? Number(valor) : valor;
  if (typeof n !== 'number' || !Number.isInteger(n)) throw new ErrorNegocio(400, mensaje);
  return n;
}

// Valida el cuerpo de la solicitud y junta los productos repetidos sumando sus cantidades
function validarItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ErrorNegocio(400, 'La solicitud debe incluir al menos un producto (items)');
  }
  if (items.length > MAX_ITEMS) {
    throw new ErrorNegocio(400, `Una solicitud admite como máximo ${MAX_ITEMS} productos distintos`);
  }
  const porProducto = new Map();
  for (const item of items) {
    const productoId = validarEntero(item && item.producto_id, 'Cada ítem necesita un producto_id entero');
    const cantidad = validarEntero(item && item.cantidad, 'Cada ítem necesita una cantidad entera');
    if (productoId <= 0) throw new ErrorNegocio(400, 'Cada ítem necesita un producto_id entero');
    if (cantidad < 1 || cantidad > MAX_CANTIDAD) {
      throw new ErrorNegocio(400, `La cantidad debe estar entre 1 y ${MAX_CANTIDAD}`);
    }
    porProducto.set(productoId, (porProducto.get(productoId) || 0) + cantidad);
  }
  return [...porProducto.entries()].map(([productoId, cantidad]) => ({ productoId, cantidad }));
}

function validarDireccion(valor) {
  const direccion = String(valor || '').trim();
  if (direccion.length < 3 || direccion.length > 255) {
    throw new ErrorNegocio(400, 'La dirección de entrega o retiro es obligatoria (3 a 255 caracteres)');
  }
  return direccion;
}

// Forma pública de una solicitud: nunca expone datos sensibles del cliente
function armarRespuesta(fila, detalle) {
  return {
    id: fila.id,
    estado: fila.estado,
    total: fila.total,
    direccion: fila.direccion,
    creado_en: fila.creado_en,
    cliente: { id: fila.usuario_id, nombre: fila.cliente_nombre, correo: fila.cliente_correo },
    items: detalle.map((d) => ({
      producto_id: d.producto_id,
      nombre: d.nombre,
      cantidad: d.cantidad,
      precio_unitario: d.precio_unitario,
      subtotal: d.cantidad * d.precio_unitario
    }))
  };
}

async function cargarCompleta(id, db) {
  const fila = await solicitudesRepository.buscarPorId(id, db);
  const detalle = await solicitudesRepository.listarDetalle(id, db);
  return armarRespuesta(fila, detalle);
}

// El cliente envía solo producto_id y cantidad: el precio, el total y el dueño los fija el servidor
async function crear(datos, actor) {
  const direccion = validarDireccion(datos.direccion);
  const items = validarItems(datos.items);

  const id = await solicitudesRepository.conTransaccion(async (db) => {
    const productos = await solicitudesRepository.obtenerProductosActivos(db, items.map((i) => i.productoId));
    const porId = new Map(productos.map((p) => [p.id, p]));

    let total = 0;
    const lineas = items.map(({ productoId, cantidad }) => {
      const producto = porId.get(productoId);
      if (!producto) {
        throw new ErrorNegocio(400, `El producto ${productoId} no existe o no está disponible`);
      }
      if (producto.stock < cantidad) {
        throw new ErrorNegocio(409, `Stock insuficiente para "${producto.nombre}" (disponible: ${producto.stock})`);
      }
      total += producto.precio * cantidad;
      return { productoId, cantidad, precioUnitario: producto.precio };
    });

    const solicitudId = await solicitudesRepository.insertarSolicitud(db, { usuarioId: actor.id, direccion, total });
    for (const linea of lineas) {
      await solicitudesRepository.insertarDetalle(db, solicitudId, linea);
    }
    return solicitudId;
  });

  return cargarCompleta(id);
}

// El ADMIN ve todas; el CLIENTE solo las suyas (el filtro lo impone el servidor, no el cliente)
async function listar(actor, filtros = {}) {
  const estado = filtros.estado ? validarEstado(filtros.estado) : null;
  const usuarioId = actor.rol === 'ADMIN' ? null : actor.id;
  return solicitudesRepository.listar({ usuarioId, estado }).then((filas) =>
    filas.map((f) => ({
      id: f.id,
      estado: f.estado,
      total: f.total,
      direccion: f.direccion,
      creado_en: f.creado_en,
      cliente: { id: f.usuario_id, nombre: f.cliente_nombre, correo: f.cliente_correo }
    }))
  );
}

async function obtener(idParam, actor) {
  const id = parsearId(idParam);
  const fila = await solicitudesRepository.buscarPorId(id);
  if (!fila) throw new ErrorNegocio(404, 'Solicitud no encontrada');
  if (actor.rol !== 'ADMIN' && fila.usuario_id !== actor.id) {
    throw new ErrorNegocio(403, 'No tienes acceso a esta solicitud');
  }
  return armarRespuesta(fila, await solicitudesRepository.listarDetalle(id));
}

// Cambia el estado aplicando la regla de negocio:
//  - ADMIN: puede aplicar cualquier transición válida.
//  - CLIENTE: solo puede cancelar una solicitud suya que siga PENDIENTE.
//  - Al CONFIRMAR se valida y descuenta el stock; al CANCELAR una CONFIRMADA se devuelve.
async function cambiarEstado(idParam, datos, actor) {
  const id = parsearId(idParam);
  const nuevo = validarEstado(datos.estado);

  await solicitudesRepository.conTransaccion(async (db) => {
    const actual = await solicitudesRepository.bloquearPorId(db, id);
    if (!actual) throw new ErrorNegocio(404, 'Solicitud no encontrada');

    if (actor.rol !== 'ADMIN') {
      if (actual.usuario_id !== actor.id) throw new ErrorNegocio(403, 'No tienes acceso a esta solicitud');
      if (nuevo !== 'CANCELADA') {
        throw new ErrorNegocio(403, 'Solo un administrador puede cambiar la solicitud a ese estado');
      }
      if (actual.estado !== 'PENDIENTE') {
        throw new ErrorNegocio(409, 'Solo puedes cancelar solicitudes que sigan pendientes');
      }
    }

    if (!TRANSICIONES[actual.estado].includes(nuevo)) {
      throw new ErrorNegocio(409, `No se puede pasar una solicitud de ${actual.estado} a ${nuevo}`);
    }

    const detalle = await solicitudesRepository.listarDetalle(id, db);
    if (nuevo === 'CONFIRMADA') {
      for (const linea of detalle) {
        const alcanzo = await solicitudesRepository.descontarStock(db, linea.producto_id, linea.cantidad);
        if (!alcanzo) {
          throw new ErrorNegocio(409, `Stock insuficiente para "${linea.nombre}": no se puede confirmar`);
        }
      }
    }
    if (nuevo === 'CANCELADA' && actual.estado === 'CONFIRMADA') {
      for (const linea of detalle) {
        await solicitudesRepository.devolverStock(db, linea.producto_id, linea.cantidad);
      }
    }
    await solicitudesRepository.actualizarEstado(db, id, nuevo);
  });

  return cargarCompleta(id);
}

module.exports = { ESTADOS, TRANSICIONES, crear, listar, obtener, cambiarEstado };
