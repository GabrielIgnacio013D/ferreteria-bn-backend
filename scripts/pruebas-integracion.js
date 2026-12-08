// Pruebas de integración de la API de Ferretería BN.
//
// Ejecuta casos reales contra la API desplegada (HTTP + base de datos) y muestra, por cada uno,
// el resultado esperado y el obtenido. No usa dependencias: solo Node 20+ (fetch incluido).
//
// Uso (desde la carpeta del backend, con el .env presente):
//   ADMIN_CORREO=... ADMIN_PASSWORD=... node --env-file=.env scripts/pruebas-integracion.js http://localhost/api
//
// Crea usuarios, una categoría y un producto de prueba con sufijo único (correos @prueba.cl).
// Las solicitudes de prueba no se pueden borrar por la API; al final se muestra el SQL de limpieza.

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const BASE = (process.argv[2] || process.env.API_URL || 'http://localhost:3000/api').replace(/\/$/, '');
const ADMIN_CORREO = process.env.ADMIN_CORREO;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SECRETO = process.env.JWT_SECRET;
const CLAVE = 'ClavePrueba12345';
const sufijo = Date.now().toString(36);
const RESULTADOS = process.env.RESULTADOS || path.join(os.tmpdir(), 'resultados-pruebas.md');

if (!ADMIN_CORREO || !ADMIN_PASSWORD) {
  console.error('Faltan las variables ADMIN_CORREO y ADMIN_PASSWORD (cuenta ADMIN existente).');
  process.exit(2);
}

const resultados = [];
let grupoActual = '';

async function llamar(metodo, ruta, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const respuesta = await fetch(BASE + ruta, {
    method: metodo,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const texto = await respuesta.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = texto;
  }
  return { status: respuesta.status, datos };
}

function grupo(nombre) {
  grupoActual = nombre;
  console.log(`\n${nombre}`);
}

function registrar(descripcion, esperado, obtenido, ok) {
  const n = resultados.length + 1;
  resultados.push({ n, grupo: grupoActual, descripcion, esperado, obtenido, ok });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${String(n).padStart(2)}  ${descripcion}  [esperado ${esperado} | obtenido ${obtenido}]`);
}

// Compara el estado HTTP y, si se entrega, una condición sobre el cuerpo (debe devolver true o un texto con el motivo)
function verificar(descripcion, r, estadoEsperado, condicion) {
  let ok = r.status === estadoEsperado;
  let obtenido = String(r.status);
  if (ok && condicion) {
    const veredicto = condicion(r.datos);
    if (veredicto !== true) {
      ok = false;
      obtenido = `${r.status} (${typeof veredicto === 'string' ? veredicto : 'cuerpo inesperado'})`;
    }
  } else if (!ok && r.datos && r.datos.error) {
    obtenido += `: ${r.datos.error}`;
  }
  registrar(descripcion, String(estadoEsperado), obtenido, ok);
  return ok;
}

function comprobar(descripcion, esperado, obtenido, ok) {
  registrar(descripcion, esperado, obtenido, ok);
  return ok;
}

// JWT HS256 firmado a mano: sirve para fabricar tokens vencidos o firmados con otro secreto
function firmarJwt(sub, { vencido = false, secreto = SECRETO } = {}) {
  const b64 = (objeto) => Buffer.from(JSON.stringify(objeto)).toString('base64url');
  const ahora = Math.floor(Date.now() / 1000);
  const cabecera = b64({ alg: 'HS256', typ: 'JWT' });
  const cuerpo = b64({
    sub: String(sub),
    iss: process.env.JWT_ISSUER || 'ferreteria-bn-backend',
    aud: process.env.JWT_AUDIENCE || 'ferreteria-bn-frontend',
    iat: ahora - 3600,
    exp: vencido ? ahora - 60 : ahora + 900
  });
  const firma = crypto.createHmac('sha256', secreto).update(`${cabecera}.${cuerpo}`).digest('base64url');
  return `${cabecera}.${cuerpo}.${firma}`;
}

const exigir = (valor, mensaje) => {
  if (!valor) throw new Error(mensaje);
  return valor;
};

async function stockDe(productoId) {
  const r = await llamar('GET', `/productos/${productoId}`);
  return r.datos ? r.datos.stock : undefined;
}

// Lee el stock actual del producto desde la API y lo compara con el esperado
async function verificarStock(descripcion, productoId, esperado) {
  const actual = await stockDe(productoId);
  return comprobar(descripcion, `stock ${esperado}`, `stock ${actual}`, actual === esperado);
}

async function crearSolicitud(token, productoId, cantidad) {
  return llamar('POST', '/solicitudes', {
    token,
    body: { direccion: 'Calle de Prueba 123, Santiago', items: [{ producto_id: productoId, cantidad }] }
  });
}

async function ejecutar() {
  console.log(`Pruebas de integración contra ${BASE}`);

  // ---------------------------------------------------------------- 1. Autenticación
  grupo('1. Autenticación y sesión');
  verificar('GET /health: el servicio y la base responden', await llamar('GET', '/health'), 200);

  const correoA = `a.${sufijo}@prueba.cl`;
  const regA = await llamar('POST', '/auth/register', {
    body: { nombre: `Cliente A ${sufijo}`, correo: correoA, password: CLAVE, rol: 'ADMIN' }
  });
  verificar(
    'Registro válido; aunque se envíe rol ADMIN, el servidor asigna CLIENTE y no devuelve contraseña',
    regA,
    201,
    (d) => (d && d.rol === 'CLIENTE' && !('password' in d) && !('password_hash' in d)) || 'rol o campos secretos incorrectos'
  );
  const idA = exigir(regA.datos && regA.datos.id, 'No se pudo registrar al cliente A: se detienen las pruebas');

  verificar('Registro con correo repetido', await llamar('POST', '/auth/register', {
    body: { nombre: 'Repetido', correo: correoA, password: CLAVE }
  }), 409);
  verificar('Registro con contraseña demasiado corta', await llamar('POST', '/auth/register', {
    body: { nombre: 'Corta', correo: `corta.${sufijo}@prueba.cl`, password: '123' }
  }), 400);
  verificar('Registro con correo inválido', await llamar('POST', '/auth/register', {
    body: { nombre: 'Sin arroba', correo: 'correo-sin-arroba', password: CLAVE }
  }), 400);

  verificar(
    'Login con contraseña incorrecta: mensaje genérico',
    await llamar('POST', '/auth/login', { body: { correo: correoA, password: 'incorrecta-123' } }),
    401,
    (d) => (d && d.error === 'Credenciales inválidas') || 'el mensaje revela información'
  );
  verificar(
    'Login con un correo que no existe: mismo mensaje genérico',
    await llamar('POST', '/auth/login', { body: { correo: `nadie.${sufijo}@prueba.cl`, password: CLAVE } }),
    401,
    (d) => (d && d.error === 'Credenciales inválidas') || 'el mensaje revela información'
  );

  const loginA = await llamar('POST', '/auth/login', { body: { correo: correoA, password: CLAVE } });
  verificar(
    'Login válido: entrega accessToken tipo Bearer',
    loginA,
    200,
    (d) => (d && d.accessToken && d.tokenType === 'Bearer') || 'sin accessToken'
  );
  const tokenA = exigir(loginA.datos && loginA.datos.accessToken, 'Sin token del cliente A');

  verificar('GET /auth/me sin token', await llamar('GET', '/auth/me'), 401);
  const alterado = tokenA.slice(0, -3) + (tokenA.endsWith('aaa') ? 'bbb' : 'aaa');
  verificar('GET /auth/me con token alterado (firma inválida)', await llamar('GET', '/auth/me', { token: alterado }), 401);
  verificar(
    'GET /auth/me con token válido: devuelve la identidad y el rol del usuario',
    await llamar('GET', '/auth/me', { token: tokenA }),
    200,
    (d) => (d && d.correo === correoA && d.rol === 'CLIENTE') || 'datos de identidad incorrectos'
  );

  if (SECRETO) {
    verificar('GET /auth/me con token vencido', await llamar('GET', '/auth/me', { token: firmarJwt(idA, { vencido: true }) }), 401);
    verificar(
      'GET /auth/me con token firmado con otro secreto',
      await llamar('GET', '/auth/me', { token: firmarJwt(idA, { secreto: 'secreto-ajeno-de-prueba-que-no-es-el-real-0123456789' }) }),
      401
    );
  } else {
    console.log('(omitidas las pruebas de token vencido y secreto ajeno: JWT_SECRET no está disponible)');
  }

  const loginAdmin = await llamar('POST', '/auth/login', { body: { correo: ADMIN_CORREO, password: ADMIN_PASSWORD } });
  verificar('Login del administrador', loginAdmin, 200, (d) => Boolean(d && d.accessToken) || 'sin accessToken');
  const tokenAdmin = exigir(loginAdmin.datos && loginAdmin.datos.accessToken, 'No se pudo iniciar sesión como administrador: revisa ADMIN_CORREO y ADMIN_PASSWORD');
  const meAdmin = await llamar('GET', '/auth/me', { token: tokenAdmin });
  verificar('GET /auth/me del administrador devuelve rol ADMIN', meAdmin, 200, (d) => (d && d.rol === 'ADMIN') || 'el rol no es ADMIN');
  const idAdmin = exigir(meAdmin.datos && meAdmin.datos.id, 'Sin id del administrador');

  const correoB = `b.${sufijo}@prueba.cl`;
  const regB = await llamar('POST', '/auth/register', { body: { nombre: `Cliente B ${sufijo}`, correo: correoB, password: CLAVE } });
  verificar('Registro de un segundo cliente (para probar acceso a registros ajenos)', regB, 201);
  const idB = exigir(regB.datos && regB.datos.id, 'No se pudo registrar al cliente B');
  const loginB = await llamar('POST', '/auth/login', { body: { correo: correoB, password: CLAVE } });
  const tokenB = exigir(loginB.datos && loginB.datos.accessToken, 'Sin token del cliente B');

  // ---------------------------------------------------------------- 2. Usuarios
  grupo('2. Gestión de usuarios (solo ADMIN)');
  verificar('GET /usuarios sin token', await llamar('GET', '/usuarios'), 401);
  verificar('GET /usuarios con rol CLIENTE', await llamar('GET', '/usuarios', { token: tokenA }), 403);
  verificar(
    'GET /usuarios como ADMIN: lista sin exponer hashes',
    await llamar('GET', '/usuarios', { token: tokenAdmin }),
    200,
    (d) => (Array.isArray(d) && d.length > 0 && d.every((u) => !('password_hash' in u))) || 'lista vacía o con hashes'
  );
  verificar('POST /usuarios con rol CLIENTE', await llamar('POST', '/usuarios', {
    token: tokenA,
    body: { nombre: 'No debe crearse', correo: `x.${sufijo}@prueba.cl`, password: CLAVE }
  }), 403);

  const correoC = `c.${sufijo}@prueba.cl`;
  const crearC = await llamar('POST', '/usuarios', {
    token: tokenAdmin,
    body: { nombre: `Usuario creado ${sufijo}`, correo: correoC, password: CLAVE, rol: 'CLIENTE' }
  });
  verificar('POST /usuarios como ADMIN: crea el usuario con el rol indicado', crearC, 201, (d) => (d && d.rol === 'CLIENTE') || 'rol incorrecto');
  const idC = exigir(crearC.datos && crearC.datos.id, 'No se pudo crear el usuario C');
  verificar('POST /usuarios con un rol inexistente', await llamar('POST', '/usuarios', {
    token: tokenAdmin,
    body: { nombre: 'Rol malo', correo: `r.${sufijo}@prueba.cl`, password: CLAVE, rol: 'SUPERUSUARIO' }
  }), 400);
  verificar('GET /usuarios/:id como ADMIN', await llamar('GET', `/usuarios/${idC}`, { token: tokenAdmin }), 200);
  verificar('GET /usuarios/999999 (no existe)', await llamar('GET', '/usuarios/999999', { token: tokenAdmin }), 404);
  verificar(
    'PUT /usuarios/:id como ADMIN: actualiza los datos',
    await llamar('PUT', `/usuarios/${idC}`, {
      token: tokenAdmin,
      body: { nombre: `Usuario editado ${sufijo}`, correo: correoC, rol: 'CLIENTE', activo: true }
    }),
    200,
    (d) => (d && d.nombre === `Usuario editado ${sufijo}`) || 'el nombre no cambió'
  );
  verificar('PUT: el ADMIN no puede cambiar su propio rol', await llamar('PUT', `/usuarios/${idAdmin}`, {
    token: tokenAdmin,
    body: { nombre: meAdmin.datos.nombre, correo: meAdmin.datos.correo, rol: 'CLIENTE', activo: true }
  }), 400);
  verificar('DELETE: el ADMIN no puede desactivar su propia cuenta', await llamar('DELETE', `/usuarios/${idAdmin}`, { token: tokenAdmin }), 400);

  // ---------------------------------------------------------------- 3. Categorías
  grupo('3. Categorías');
  const listaCategorias = await llamar('GET', '/categorias');
  verificar('GET /categorias es público y trae la cantidad de productos', listaCategorias, 200,
    (d) => (Array.isArray(d) && d.length > 0 && d.every((c) => typeof c.productos === 'number')) || 'lista inválida');
  const categoriaConProductos = exigir(
    (listaCategorias.datos || []).find((c) => c.productos > 0),
    'No hay ninguna categoría con productos'
  );
  verificar('POST /categorias sin token', await llamar('POST', '/categorias', { body: { nombre: 'Sin token' } }), 401);
  verificar('POST /categorias con rol CLIENTE', await llamar('POST', '/categorias', { token: tokenA, body: { nombre: 'Sin permiso' } }), 403);
  verificar('POST /categorias con nombre vacío', await llamar('POST', '/categorias', { token: tokenAdmin, body: { nombre: '' } }), 400);
  const crearCat = await llamar('POST', '/categorias', {
    token: tokenAdmin,
    body: { nombre: `Prueba ${sufijo}`, descripcion: 'Categoría temporal de pruebas' }
  });
  verificar('POST /categorias como ADMIN', crearCat, 201);
  const idCat = exigir(crearCat.datos && crearCat.datos.id, 'No se pudo crear la categoría de prueba');
  verificar('POST /categorias con un nombre repetido', await llamar('POST', '/categorias', {
    token: tokenAdmin,
    body: { nombre: `Prueba ${sufijo}` }
  }), 409);
  verificar('PUT /categorias/:id como ADMIN', await llamar('PUT', `/categorias/${idCat}`, {
    token: tokenAdmin,
    body: { nombre: `Prueba ${sufijo} editada`, descripcion: 'Editada' }
  }), 200, (d) => (d && d.nombre === `Prueba ${sufijo} editada`) || 'el nombre no cambió');
  verificar('DELETE de una categoría que aún tiene productos queda bloqueado', await llamar('DELETE', `/categorias/${categoriaConProductos.id}`, { token: tokenAdmin }), 409);
  verificar('DELETE de una categoría vacía', await llamar('DELETE', `/categorias/${idCat}`, { token: tokenAdmin }), 204);

  // ---------------------------------------------------------------- 4. Productos
  grupo('4. Catálogo de productos');
  verificar('GET /productos es público y cada producto trae el campo oferta', await llamar('GET', '/productos'), 200,
    (d) => (Array.isArray(d) && d.length > 0 && d.every((p) => typeof p.oferta === 'boolean')) || 'falta el campo oferta');
  verificar('GET /productos/999999 (no existe)', await llamar('GET', '/productos/999999'), 404);

  const cuerpoProducto = {
    nombre: `Producto prueba ${sufijo}`,
    descripcion: 'Producto temporal de pruebas',
    precio: 1000,
    stock: 5,
    stock_critico: 2,
    categoria_id: categoriaConProductos.id,
    oferta: true
  };
  verificar('POST /productos sin token', await llamar('POST', '/productos', { body: cuerpoProducto }), 401);
  verificar('POST /productos con rol CLIENTE', await llamar('POST', '/productos', { token: tokenA, body: cuerpoProducto }), 403);
  verificar('POST /productos con precio 0', await llamar('POST', '/productos', { token: tokenAdmin, body: { ...cuerpoProducto, precio: 0 } }), 400);
  verificar('POST /productos con stock negativo', await llamar('POST', '/productos', { token: tokenAdmin, body: { ...cuerpoProducto, stock: -1 } }), 400);
  verificar('POST /productos con oferta que no es verdadero/falso', await llamar('POST', '/productos', { token: tokenAdmin, body: { ...cuerpoProducto, oferta: 'si' } }), 400);
  const crearProd = await llamar('POST', '/productos', { token: tokenAdmin, body: cuerpoProducto });
  verificar('POST /productos como ADMIN (en oferta)', crearProd, 201, (d) => (d && d.oferta === true) || 'oferta no guardada');
  const idProd = exigir(crearProd.datos && crearProd.datos.id, 'No se pudo crear el producto de prueba');
  verificar('GET /productos/:id devuelve el producto creado', await llamar('GET', `/productos/${idProd}`), 200,
    (d) => (d && d.nombre === cuerpoProducto.nombre) || 'datos distintos');
  verificar('PUT /productos/:id como ADMIN: cambia precio y oferta', await llamar('PUT', `/productos/${idProd}`, {
    token: tokenAdmin,
    body: { ...cuerpoProducto, precio: 1500, oferta: false }
  }), 200, (d) => (d && d.precio === 1500 && d.oferta === false) || 'cambios no aplicados');
  const PRECIO = 1500;
  verificar('PATCH /productos/:id/stock con rol CLIENTE', await llamar('PATCH', `/productos/${idProd}/stock`, { token: tokenA, body: { stock: 99 } }), 403);
  verificar('PATCH /productos/:id/stock con valor negativo', await llamar('PATCH', `/productos/${idProd}/stock`, { token: tokenAdmin, body: { stock: -1 } }), 400);
  verificar('PATCH /productos/:id/stock como ADMIN', await llamar('PATCH', `/productos/${idProd}/stock`, { token: tokenAdmin, body: { stock: 5 } }), 200,
    (d) => (d && d.stock === 5) || 'stock no actualizado');

  // ---------------------------------------------------------------- 5. Solicitudes
  grupo('5. Flujo principal: solicitudes');
  verificar('POST /solicitudes sin token', await llamar('POST', '/solicitudes', { body: { direccion: 'Calle 1', items: [{ producto_id: idProd, cantidad: 1 }] } }), 401);
  verificar('POST /solicitudes sin productos', await llamar('POST', '/solicitudes', { token: tokenA, body: { direccion: 'Calle de Prueba 123', items: [] } }), 400);
  verificar('POST /solicitudes con despacho y sin dirección', await llamar('POST', '/solicitudes', { token: tokenA, body: { modalidad: 'DESPACHO', items: [{ producto_id: idProd, cantidad: 1 }] } }), 400);
  verificar('POST /solicitudes con un producto que no existe', await crearSolicitud(tokenA, 999999, 1), 400);
  verificar(
    'POST /solicitudes con más unidades que el stock',
    await crearSolicitud(tokenA, idProd, 6),
    409,
    (d) => (d && /Stock insuficiente/.test(d.error)) || 'mensaje sin "Stock insuficiente"'
  );

  const crear1 = await llamar('POST', '/solicitudes', {
    token: tokenA,
    // Se intenta imponer precio y total desde el cliente: el servidor debe ignorarlos
    body: { direccion: 'Calle de Prueba 123, Santiago', total: 1, items: [{ producto_id: idProd, cantidad: 2, precio: 1 }] }
  });
  verificar(
    'POST /solicitudes válida: queda PENDIENTE y el total lo calcula el servidor con el precio de la base',
    crear1,
    201,
    (d) => (d && d.estado === 'PENDIENTE' && d.total === PRECIO * 2 && d.cliente && d.cliente.id === idA) || 'estado, total o dueño incorrectos'
  );
  const idSol = exigir(crear1.datos && crear1.datos.id, 'No se pudo crear la solicitud de prueba');
  await verificarStock('Crear la solicitud no descuenta stock todavía', idProd, 5);

  verificar(
    'GET /solicitudes como CLIENTE: solo ve las suyas',
    await llamar('GET', '/solicitudes', { token: tokenA }),
    200,
    (d) => (Array.isArray(d) && d.some((s) => s.id === idSol) && d.every((s) => s.cliente.id === idA)) || 'incluye solicitudes ajenas'
  );
  verificar(
    'GET /solicitudes como ADMIN: ve las de todos',
    await llamar('GET', '/solicitudes', { token: tokenAdmin }),
    200,
    (d) => (Array.isArray(d) && d.some((s) => s.id === idSol)) || 'no aparece la solicitud'
  );
  verificar(
    'GET /solicitudes?estado=PENDIENTE como ADMIN: filtra por estado',
    await llamar('GET', '/solicitudes?estado=PENDIENTE', { token: tokenAdmin }),
    200,
    (d) => (Array.isArray(d) && d.every((s) => s.estado === 'PENDIENTE')) || 'trae otros estados'
  );
  verificar('GET /solicitudes/:id de otro cliente', await llamar('GET', `/solicitudes/${idSol}`, { token: tokenB }), 403);
  verificar(
    'GET /solicitudes/:id del propio cliente: trae el detalle',
    await llamar('GET', `/solicitudes/${idSol}`, { token: tokenA }),
    200,
    (d) => (d && Array.isArray(d.items) && d.items.length === 1 && d.items[0].cantidad === 2) || 'detalle incorrecto'
  );
  verificar('GET /solicitudes/999999 (no existe)', await llamar('GET', '/solicitudes/999999', { token: tokenAdmin }), 404);

  verificar('PATCH estado: el CLIENTE no puede confirmar', await llamar('PATCH', `/solicitudes/${idSol}/estado`, { token: tokenA, body: { estado: 'CONFIRMADA' } }), 403);
  verificar('PATCH estado con un valor inexistente', await llamar('PATCH', `/solicitudes/${idSol}/estado`, { token: tokenAdmin, body: { estado: 'XYZ' } }), 400);
  verificar('PATCH estado: PENDIENTE no puede saltar a ENTREGADA', await llamar('PATCH', `/solicitudes/${idSol}/estado`, { token: tokenAdmin, body: { estado: 'ENTREGADA' } }), 409);
  verificar('PATCH estado: el ADMIN confirma', await llamar('PATCH', `/solicitudes/${idSol}/estado`, { token: tokenAdmin, body: { estado: 'CONFIRMADA' } }), 200,
    (d) => (d && d.estado === 'CONFIRMADA') || 'estado no cambiado');
  await verificarStock('Al confirmar se descuenta el stock (5 - 2)', idProd, 3);
  verificar('PATCH estado: CONFIRMADA pasa a ENVIADA', await llamar('PATCH', `/solicitudes/${idSol}/estado`, { token: tokenAdmin, body: { estado: 'ENVIADA' } }), 200);
  verificar('PATCH estado: ENVIADA pasa a ENTREGADA', await llamar('PATCH', `/solicitudes/${idSol}/estado`, { token: tokenAdmin, body: { estado: 'ENTREGADA' } }), 200);
  verificar('PATCH estado: ENTREGADA es final y no admite cambios', await llamar('PATCH', `/solicitudes/${idSol}/estado`, { token: tokenAdmin, body: { estado: 'CANCELADA' } }), 409);

  const crear2 = await crearSolicitud(tokenA, idProd, 1);
  verificar('Segunda solicitud del cliente A', crear2, 201);
  const idSol2 = exigir(crear2.datos && crear2.datos.id, 'No se pudo crear la segunda solicitud');
  verificar('El CLIENTE cancela su propia solicitud pendiente', await llamar('PATCH', `/solicitudes/${idSol2}/estado`, { token: tokenA, body: { estado: 'CANCELADA' } }), 200,
    (d) => (d && d.estado === 'CANCELADA') || 'estado no cambiado');
  await verificarStock('Cancelar una solicitud pendiente no altera el stock', idProd, 3);

  const crear3 = await crearSolicitud(tokenA, idProd, 2);
  const idSol3 = exigir(crear3.datos && crear3.datos.id, 'No se pudo crear la tercera solicitud');
  await llamar('PATCH', `/solicitudes/${idSol3}/estado`, { token: tokenAdmin, body: { estado: 'CONFIRMADA' } });
  await verificarStock('Confirmar la tercera solicitud descuenta 2 unidades', idProd, 1);
  verificar('Cancelar una solicitud ya confirmada', await llamar('PATCH', `/solicitudes/${idSol3}/estado`, { token: tokenAdmin, body: { estado: 'CANCELADA' } }), 200);
  await verificarStock('Al cancelar una confirmada se devuelve el stock', idProd, 3);

  // Dos solicitudes que juntas piden más de lo disponible (3 unidades): la segunda no se puede confirmar
  const crear4 = await crearSolicitud(tokenA, idProd, 3);
  const crear5 = await crearSolicitud(tokenB, idProd, 3);
  verificar('Dos solicitudes pendientes de 3 unidades cada una (el stock alcanza para cada una por separado)', crear4, 201);
  const idSol4 = exigir(crear4.datos && crear4.datos.id, 'No se pudo crear la solicitud 4');
  const idSol5 = exigir(crear5.datos && crear5.datos.id, 'No se pudo crear la solicitud 5');
  verificar('Confirmar la primera descuenta todo el stock disponible', await llamar('PATCH', `/solicitudes/${idSol4}/estado`, { token: tokenAdmin, body: { estado: 'CONFIRMADA' } }), 200);
  verificar(
    'Confirmar la segunda se bloquea por stock insuficiente',
    await llamar('PATCH', `/solicitudes/${idSol5}/estado`, { token: tokenAdmin, body: { estado: 'CONFIRMADA' } }),
    409,
    (d) => (d && /Stock insuficiente/.test(d.error)) || 'mensaje sin "Stock insuficiente"'
  );
  await verificarStock('El stock quedó en cero y no negativo', idProd, 0);
  await llamar('PATCH', `/solicitudes/${idSol5}/estado`, { token: tokenAdmin, body: { estado: 'CANCELADA' } });
  await llamar('PATCH', `/solicitudes/${idSol4}/estado`, { token: tokenAdmin, body: { estado: 'CANCELADA' } });

  // ---------------------------------------------------------------- 6. Bajas lógicas
  await pruebasFormaE(tokenAdmin, tokenB);

  grupo('11. Desactivación (se conserva el historial)');
  verificar('DELETE /productos/:id desactiva el producto', await llamar('DELETE', `/productos/${idProd}`, { token: tokenAdmin }), 204);
  verificar('El producto desactivado deja de aparecer en el catálogo', await llamar('GET', `/productos/${idProd}`), 404);
  verificar('DELETE /usuarios/:id desactiva al usuario', await llamar('DELETE', `/usuarios/${idC}`, { token: tokenAdmin }), 204);
  verificar('Un usuario desactivado no puede iniciar sesión', await llamar('POST', '/auth/login', { body: { correo: correoC, password: CLAVE } }), 401);
  await llamar('DELETE', `/usuarios/${idA}`, { token: tokenAdmin });
  verificar('Un token emitido antes de desactivar la cuenta deja de servir', await llamar('GET', '/auth/me', { token: tokenA }), 401);
  await llamar('DELETE', `/usuarios/${idB}`, { token: tokenAdmin });
}

// ------------------------------------------------------------------ 7. Forma E: Ferretería Los Maestros
async function pruebasFormaE(tokenAdmin, tokenB) {
  grupo('7. Rol Vendedor, subcategorías y perfil');
  const correoV = `v.${sufijo}@prueba.cl`;
  const regV = await llamar('POST', '/usuarios', {
    token: tokenAdmin,
    body: { nombre: `Vendedor ${sufijo}`, correo: correoV, password: CLAVE, rol: 'VENDEDOR' }
  });
  verificar('ADMIN crea un usuario con rol VENDEDOR', regV, 201, (d) => (d && d.rol === 'VENDEDOR') || 'rol incorrecto');
  const idV = exigir(regV.datos && regV.datos.id, 'No se pudo crear al vendedor');
  const loginV = await llamar('POST', '/auth/login', { body: { correo: correoV, password: CLAVE } });
  const tokenV = exigir(loginV.datos && loginV.datos.accessToken, 'Sin token del vendedor');
  verificar('El VENDEDOR no gestiona usuarios (GET /usuarios)', await llamar('GET', '/usuarios', { token: tokenV }), 403);
  verificar('El VENDEDOR no crea productos (catálogo es del ADMIN)', await llamar('POST', '/productos', { token: tokenV, body: {} }), 403);

  const cat = await llamar('POST', '/categorias', { token: tokenAdmin, body: { nombre: `Cat FE ${sufijo}` } });
  verificar('POST /categorias crea una categoría raíz', cat, 201, (d) => (d && d.padre_id === null) || 'padre_id inesperado');
  const idCat = exigir(cat.datos && cat.datos.id, 'No se pudo crear la categoría');
  const sub = await llamar('POST', '/categorias', { token: tokenAdmin, body: { nombre: `Sub FE ${sufijo}`, padre_id: idCat } });
  verificar('POST /categorias con padre_id crea una subcategoría', sub, 201, (d) => (d && d.padre_id === idCat) || 'padre no asociado');
  const idSub = exigir(sub.datos && sub.datos.id, 'No se pudo crear la subcategoría');
  verificar('No se admiten sub-subcategorías (un solo nivel)', await llamar('POST', '/categorias', { token: tokenAdmin, body: { nombre: `Sub2 FE ${sufijo}`, padre_id: idSub } }), 400);
  verificar('Categoría padre inexistente', await llamar('POST', '/categorias', { token: tokenAdmin, body: { nombre: `Sub3 FE ${sufijo}`, padre_id: 999999 } }), 404);
  verificar('No se elimina una categoría con subcategorías', await llamar('DELETE', `/categorias/${idCat}`, { token: tokenAdmin }), 409);

  verificar('PATCH /auth/me: el cliente edita su perfil', await llamar('PATCH', '/auth/me', { token: tokenB, body: { nombre: `Cliente B ${sufijo}`, telefono: '+56 9 1234 5678', direccion: 'Av. del Mar 1500, La Serena' } }), 200,
    (d) => (d && d.telefono === '+56 9 1234 5678') || 'perfil no actualizado');
  verificar('PATCH /auth/me con teléfono inválido', await llamar('PATCH', '/auth/me', { token: tokenB, body: { nombre: 'X', telefono: 'abc' } }), 400);

  grupo('8. Cobertura de despacho');
  verificar('GET /cobertura (público): zona de la tienda', await llamar('GET', '/cobertura'), 200, (d) => (d && d.tienda && d.radio_km > 0) || 'sin zona');
  verificar('Dirección en el centro de La Serena: dentro de la zona', await llamar('GET', '/cobertura?lat=-29.9027&lng=-71.2519'), 200, (d) => d && d.dentro === true || 'debería estar dentro');
  verificar('Dirección en Santiago: fuera de la zona', await llamar('GET', '/cobertura?lat=-33.4489&lng=-70.6693'), 200, (d) => d && d.dentro === false || 'debería estar fuera');
  verificar('Coordenadas no numéricas', await llamar('GET', '/cobertura?lat=abc&lng=1'), 400);

  grupo('9. Pedidos con retiro/despacho, stock y cuenta corriente');
  const prod = await llamar('POST', '/productos', {
    token: tokenAdmin,
    body: { nombre: `Producto prueba FE ${sufijo}`, descripcion: 'Producto temporal', precio: 1000, stock: 10, stock_critico: 3, categoria_id: idSub }
  });
  verificar('ADMIN crea un producto en una subcategoría', prod, 201);
  const idP = exigir(prod.datos && prod.datos.id, 'No se pudo crear el producto');
  const items = (cantidad) => [{ producto_id: idP, cantidad }];

  verificar('El VENDEDOR actualiza el inventario (PATCH stock)', await llamar('PATCH', `/productos/${idP}/stock`, { token: tokenV, body: { stock: 8 } }), 200);
  await verificarStock('El stock quedó en 8', idP, 8);

  verificar('Pedido con despacho sin coordenadas', await llamar('POST', '/solicitudes', { token: tokenB, body: { modalidad: 'DESPACHO', direccion: 'Obra 1, La Serena', items: items(1) } }), 400);
  verificar('Pedido con despacho fuera de la zona de cobertura', await llamar('POST', '/solicitudes', { token: tokenB, body: { modalidad: 'DESPACHO', direccion: 'Obra lejana, Santiago', latitud: -33.4489, longitud: -70.6693, items: items(1) } }), 409);
  await verificarStock('Un despacho rechazado no descuenta stock', idP, 8);
  const despacho = await llamar('POST', '/solicitudes', { token: tokenB, body: { modalidad: 'DESPACHO', direccion: 'Obra 2, La Serena', latitud: -29.9027, longitud: -71.2519, items: items(1) } });
  verificar('Pedido con despacho dentro de la zona', despacho, 201, (d) => (d && d.modalidad === 'DESPACHO' && d.total === 1000) || 'modalidad o total incorrectos');
  await verificarStock('Crear el pedido no descuenta stock todavía', idP, 8);
  verificar('Pedido con retiro en tienda (sin dirección)', await llamar('POST', '/solicitudes', { token: tokenB, body: { modalidad: 'RETIRO', items: items(1) } }), 201, (d) => (d && d.modalidad === 'RETIRO') || 'modalidad incorrecta');
  const idDespacho = despacho.datos.id;
  verificar('El VENDEDOR confirma el pedido de despacho', await llamar('PATCH', `/solicitudes/${idDespacho}/estado`, { token: tokenV, body: { estado: 'CONFIRMADA' } }), 200);
  await verificarStock('Al confirmar se descuenta el stock (8 - 1)', idP, 7);
  verificar('Más unidades que el stock: 409 sin stock negativo', await llamar('POST', '/solicitudes', { token: tokenB, body: { modalidad: 'RETIRO', items: items(50) } }), 409);
  await verificarStock('El stock no cambió tras el rechazo', idP, 7);
  verificar('Modalidad inválida', await llamar('POST', '/solicitudes', { token: tokenB, body: { modalidad: 'DRON', items: items(1) } }), 400);

  verificar('Cuenta corriente sin estar habilitado', await llamar('POST', '/solicitudes', { token: tokenB, body: { forma_pago: 'CUENTA_CORRIENTE', items: items(1) } }), 403);
  const idB = (await llamar('GET', '/auth/me', { token: tokenB })).datos.id;
  const habilitar = await llamar('PUT', `/usuarios/${idB}`, { token: tokenAdmin, body: { nombre: `Cliente B ${sufijo}`, correo: `b.${sufijo}@prueba.cl`, rol: 'CLIENTE', activo: true, cuenta_corriente: true, limite_credito: 3000 } });
  verificar('ADMIN habilita la cuenta corriente con límite de $3.000', habilitar, 200, (d) => (d && d.cuenta_corriente === true && d.limite_credito === 3000) || 'cuenta no habilitada');
  const cc1 = await llamar('POST', '/solicitudes', { token: tokenB, body: { forma_pago: 'CUENTA_CORRIENTE', items: items(2) } });
  verificar('Pedido a cuenta corriente dentro del límite', cc1, 201, (d) => (d && d.forma_pago === 'CUENTA_CORRIENTE' && d.pagada === false) || 'forma de pago incorrecta');
  const idCc = exigir(cc1.datos && cc1.datos.id, 'No se creó el pedido a cuenta corriente');
  verificar('GET /cuenta-corriente/me: saldo pendiente de $2.000', await llamar('GET', '/cuenta-corriente/me', { token: tokenB }), 200, (d) => (d && d.saldo_pendiente === 2000 && d.disponible === 1000) || 'saldo incorrecto');
  verificar('Pedido que supera el límite de crédito', await llamar('POST', '/solicitudes', { token: tokenB, body: { forma_pago: 'CUENTA_CORRIENTE', items: items(2) } }), 409);

  verificar('Un cliente no ve la cuenta de otro (403)', await llamar('GET', `/cuenta-corriente/${idB}`, { token: (await llamar('POST', '/auth/login', { body: { correo: `a.${sufijo}@prueba.cl`, password: CLAVE } })).datos?.accessToken }), 403);
  verificar('El VENDEDOR consulta la cuenta de un cliente', await llamar('GET', `/cuenta-corriente/${idB}`, { token: tokenV }), 200, (d) => (d && d.saldo_pendiente === 2000) || 'saldo incorrecto');
  verificar('El cliente no registra pagos (403)', await llamar('PATCH', `/solicitudes/${idCc}/pago`, { token: tokenB }), 403);
  verificar('El VENDEDOR registra el pago', await llamar('PATCH', `/solicitudes/${idCc}/pago`, { token: tokenV }), 200, (d) => (d && d.pagada === true) || 'no quedó pagada');
  verificar('El saldo pendiente vuelve a $0', await llamar('GET', '/cuenta-corriente/me', { token: tokenB }), 200, (d) => (d && d.saldo_pendiente === 0) || 'saldo distinto de 0');
  verificar('No se paga dos veces la misma solicitud', await llamar('PATCH', `/solicitudes/${idCc}/pago`, { token: tokenV }), 409);

  grupo('10. Reportes y alertas');
  verificar('Reporte de productos críticos (VENDEDOR)', await llamar('GET', '/reportes/criticos', { token: tokenV }), 200, (d) => Array.isArray(d) || 'no es una lista');
  verificar('Reporte de más vendidos (ADMIN)', await llamar('GET', '/reportes/mas-vendidos?limite=5', { token: tokenAdmin }), 200, (d) => (Array.isArray(d) && d.length <= 5) || 'lista incorrecta');
  verificar('Más vendidos con límite inválido', await llamar('GET', '/reportes/mas-vendidos?limite=0', { token: tokenAdmin }), 400);
  verificar('Compras por cliente (ADMIN)', await llamar('GET', '/reportes/compras-por-cliente', { token: tokenAdmin }), 200, (d) => (Array.isArray(d) && d.some((c) => c.id === idB)) || 'falta el cliente de prueba');
  verificar('Los reportes no son para CLIENTE', await llamar('GET', '/reportes/criticos', { token: tokenB }), 403);

  await llamar('DELETE', `/productos/${idP}`, { token: tokenAdmin });
  await llamar('DELETE', `/usuarios/${idV}`, { token: tokenAdmin });
}

function informe() {
  const fallidos = resultados.filter((r) => !r.ok);
  const limpiar = (texto) => String(texto).replace(/\|/g, '/').replace(/\n/g, ' ');
  const lineas = [
    '# Resultados de las pruebas de integración',
    '',
    `- **Fecha:** ${new Date().toISOString()}`,
    `- **API probada:** ${BASE}`,
    `- **Resultado:** ${resultados.length - fallidos.length} de ${resultados.length} casos correctos`,
    '',
    '| N.º | Grupo | Caso | Esperado | Obtenido | Resultado |',
    '|---|---|---|---|---|---|',
    ...resultados.map((r) => `| ${r.n} | ${limpiar(r.grupo)} | ${limpiar(r.descripcion)} | ${limpiar(r.esperado)} | ${limpiar(r.obtenido)} | ${r.ok ? 'Correcto' : 'FALLA'} |`)
  ];
  fs.writeFileSync(RESULTADOS, lineas.join('\n') + '\n', 'utf8');
  console.log(`\nResumen: ${resultados.length - fallidos.length} de ${resultados.length} casos correctos.`);
  console.log(`Informe en Markdown: ${RESULTADOS}`);
  console.log('\nLimpieza opcional de los datos de prueba (psql):');
  console.log("  DELETE FROM solicitudes WHERE usuario_id IN (SELECT id FROM usuarios WHERE correo LIKE '%@prueba.cl');");
  console.log("  DELETE FROM productos WHERE nombre LIKE 'Producto prueba %';");
  console.log("  DELETE FROM usuarios WHERE correo LIKE '%@prueba.cl';");
  return fallidos.length;
}

ejecutar()
  .catch((error) => {
    const causa = error.cause && error.cause.code ? ` (${error.cause.code}: ¿la API está en ${BASE}?)` : '';
    console.error(`\nLas pruebas se interrumpieron: ${error.message}${causa}`);
    process.exitCode = 2;
  })
  .finally(() => {
    const fallidos = informe();
    if (fallidos > 0 && !process.exitCode) process.exitCode = 1;
  });
