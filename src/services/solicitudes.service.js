const solicitudesRepository = require('../repositories/solicitudes.repository');
const cuentaRepository = require('../repositories/cuenta.repository');
const coberturaService = require('./cobertura.service');
const { ErrorNegocio } = require('./auth.service');

// ADMIN y VENDEDOR gestionan todas las solicitudes; el CLIENTE solo las suyas
const PERSONAL = ['ADMIN', 'VENDEDOR'];
const MODALIDADES = ['RETIRO', 'DESPACHO'];
const FORMAS_PAGO = ['CONTADO', 'CUENTA_CORRIENTE'];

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


function validarModalidad(valor) {
  const modalidad = String(valor || 'RETIRO').trim().toUpperCase();
  if (!MODALIDADES.includes(modalidad)) {
    throw new ErrorNegocio(400, `La modalidad debe ser una de: ${MODALIDADES.join(', ')}`);
  }
  return modalidad;
}

function validarFormaPago(valor) {
  const forma = String(valor || 'CONTADO').trim().toUpperCase();
  if (!FORMAS_PAGO.includes(forma)) {
    throw new ErrorNegocio(400, `La forma de pago debe ser una de: ${FORMAS_PAGO.join(', ')}`);
  }
  return forma;
}

const redondear = (n) => Math.round(n * 1e6) / 1e6;

// RETIRO: no necesita dirección. DESPACHO: dirección obligatoria y dentro de la zona de cobertura (409 si no).
function resolverEntrega(datos) {
  const modalidad = validarModalidad(datos.modalidad);
  if (modalidad === 'RETIRO') {
    const texto = String(datos.direccion ?? '').trim();
    return {
      modalidad,
      direccion: texto === '' ? 'Retiro en tienda' : validarDireccion(texto),
      latitud: null,
      longitud: null
    };
  }
  const direccion = validarDireccion(datos.direccion);
  const { latitud, longitud } = coberturaService.parsearCoordenadas(datos.latitud, datos.longitud);
  const cobertura = coberturaService.evaluar(latitud, longitud);
  if (!cobertura.dentro) {
    throw new ErrorNegocio(
      409,
      `La dirección está fuera de la zona de cobertura de despacho (a ${cobertura.distancia_km} km; máximo ${cobertura.radio_km} km)`
    );
  }
  return { modalidad, direccion, latitud: redondear(latitud), longitud: redondear(longitud) };
}

// Forma pública de una solicitud: nunca expone datos sensibles del cliente
function armarRespuesta(fila, detalle) {
  return {
    id: fila.id,
    estado: fila.estado,
    total: fila.total,
    direccion: fila.direccion,
    modalidad: fila.modalidad,
    forma_pago: fila.forma_pago,
    pagada: fila.pagada,
    latitud: fila.latitud === null ? null : Number(fila.latitud),
    longitud: fila.longitud === null ? null : Number(fila.longitud),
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
  const entrega = resolverEntrega(datos);
  const formaPago = validarFormaPago(datos.forma_pago);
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

    // Cuenta corriente: solo clientes habilitados, y sin superar su límite de crédito
    if (formaPago === 'CUENTA_CORRIENTE') {
      const cuenta = await cuentaRepository.bloquearCuenta(db, actor.id);
      if (!cuenta || !cuenta.cuenta_corriente) {
        throw new ErrorNegocio(403, 'Tu cuenta no tiene cuenta corriente habilitada');
      }
      const saldo = await cuentaRepository.saldoPendiente(actor.id, db);
      if (saldo + total > cuenta.limite_credito) {
        throw new ErrorNegocio(
          409,
          `La compra supera tu límite de crédito (disponible: ${Math.max(cuenta.limite_credito - saldo, 0)})`
        );
      }
    }

    const solicitudId = await solicitudesRepository.insertarSolicitud(db, {
      usuarioId: actor.id,
      total,
      formaPago,
      ...entrega
    });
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
  const usuarioId = PERSONAL.includes(actor.rol) ? null : actor.id;
  return solicitudesRepository.listar({ usuarioId, estado }).then((filas) =>
    filas.map((f) => ({
      id: f.id,
      estado: f.estado,
      total: f.total,
      direccion: f.direccion,
      modalidad: f.modalidad,
      forma_pago: f.forma_pago,
      pagada: f.pagada,
      creado_en: f.creado_en,
      cliente: { id: f.usuario_id, nombre: f.cliente_nombre, correo: f.cliente_correo }
    }))
  );
}

async function obtener(idParam, actor) {
  const id = parsearId(idParam);
  const fila = await solicitudesRepository.buscarPorId(id);
  if (!fila) throw new ErrorNegocio(404, 'Solicitud no encontrada');
  if (!PERSONAL.includes(actor.rol) && fila.usuario_id !== actor.id) {
    throw new ErrorNegocio(403, 'No tienes acceso a esta solicitud');
  }
  return armarRespuesta(fila, await solicitudesRepository.listarDetalle(id));
}

// Cambia el estado aplicando la regla de negocio:
//  - ADMIN y VENDEDOR: pueden aplicar cualquier transición válida.
//  - CLIENTE: solo puede cancelar una solicitud suya que siga PENDIENTE.
//  - Al CONFIRMAR se valida y descuenta el stock; al CANCELAR una CONFIRMADA se devuelve.
async function cambiarEstado(idParam, datos, actor) {
  const id = parsearId(idParam);
  const nuevo = validarEstado(datos.estado);

  await solicitudesRepository.conTransaccion(async (db) => {
    const actual = await solicitudesRepository.bloquearPorId(db, id);
    if (!actual) throw new ErrorNegocio(404, 'Solicitud no encontrada');

    if (!PERSONAL.includes(actor.rol)) {
      if (actual.usuario_id !== actor.id) throw new ErrorNegocio(403, 'No tienes acceso a esta solicitud');
      if (nuevo !== 'CANCELADA') {
        throw new ErrorNegocio(403, 'Solo el personal de la tienda puede cambiar la solicitud a ese estado');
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

// El personal registra que el cliente pagó una solicitud a cuenta corriente (baja su saldo pendiente)
async function registrarPago(idParam) {
  const id = parsearId(idParam);
  await solicitudesRepository.conTransaccion(async (db) => {
    const actual = await solicitudesRepository.bloquearPorId(db, id);
    if (!actual) throw new ErrorNegocio(404, 'Solicitud no encontrada');
    if (actual.forma_pago !== 'CUENTA_CORRIENTE') {
      throw new ErrorNegocio(409, 'Solo las solicitudes a cuenta corriente registran un pago posterior');
    }
    if (actual.estado === 'CANCELADA') {
      throw new ErrorNegocio(409, 'No se puede registrar el pago de una solicitud cancelada');
    }
    if (actual.pagada) throw new ErrorNegocio(409, 'La solicitud ya está pagada');
    await solicitudesRepository.marcarPagada(db, id);
  });
  return cargarCompleta(id);
}

module.exports = { ESTADOS, TRANSICIONES, PERSONAL, crear, listar, obtener, cambiarEstado, registrarPago };

