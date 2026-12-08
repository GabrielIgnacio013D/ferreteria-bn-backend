const pool = require('../config/db');

const SELECT_SOLICITUD = `
  SELECT s.id, s.estado, s.total, s.direccion, s.creado_en,
         s.modalidad, s.forma_pago, s.pagada, s.latitud, s.longitud,
         u.id AS usuario_id, u.nombre AS cliente_nombre, u.correo AS cliente_correo
  FROM solicitudes s
  JOIN usuarios u ON u.id = s.usuario_id
`;

// Ejecuta varias consultas como una sola operación: o se guardan todas o ninguna
async function conTransaccion(trabajo) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await trabajo(client);
    await client.query('COMMIT');
    return resultado;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// usuarioId = null devuelve las de todos (uso del ADMIN)
async function listar({ usuarioId = null, estado = null } = {}) {
  const result = await pool.query(
    `${SELECT_SOLICITUD}
     WHERE ($1::int IS NULL OR s.usuario_id = $1::int)
       AND ($2::text IS NULL OR s.estado = $2::text)
     ORDER BY s.id DESC`,
    [usuarioId, estado]
  );
  return result.rows;
}

async function buscarPorId(id, db = pool) {
  const result = await db.query(`${SELECT_SOLICITUD} WHERE s.id = $1`, [id]);
  return result.rows[0] || null;
}

// Bloquea la fila hasta terminar la transacción, para que dos cambios de estado no se pisen
async function bloquearPorId(db, id) {
  const result = await db.query('SELECT id, usuario_id, estado, forma_pago, pagada FROM solicitudes WHERE id = $1 FOR UPDATE', [id]);
  return result.rows[0] || null;
}

async function listarDetalle(solicitudId, db = pool) {
  const result = await db.query(
    `SELECT d.producto_id, p.nombre, d.cantidad, d.precio_unitario
     FROM detalle_solicitud d
     JOIN productos p ON p.id = d.producto_id
     WHERE d.solicitud_id = $1
     ORDER BY d.producto_id`,
    [solicitudId]
  );
  return result.rows;
}

// Lee los productos pedidos y bloquea sus filas (FOR UPDATE) mientras dura la transacción
async function obtenerProductosActivos(db, ids) {
  const result = await db.query(
    'SELECT id, nombre, precio, stock FROM productos WHERE id = ANY($1::int[]) AND activo = TRUE ORDER BY id FOR UPDATE',
    [ids]
  );
  return result.rows;
}

async function insertarSolicitud(db, { usuarioId, direccion, total, modalidad, formaPago, latitud, longitud }) {
  const result = await db.query(
    `INSERT INTO solicitudes (usuario_id, direccion, total, modalidad, forma_pago, latitud, longitud)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [usuarioId, direccion, total, modalidad, formaPago, latitud, longitud]
  );
  return result.rows[0].id;
}

async function insertarDetalle(db, solicitudId, { productoId, cantidad, precioUnitario }) {
  await db.query(
    'INSERT INTO detalle_solicitud (solicitud_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)',
    [solicitudId, productoId, cantidad, precioUnitario]
  );
}

async function marcarPagada(db, id) {
  await db.query('UPDATE solicitudes SET pagada = TRUE WHERE id = $1', [id]);
}

async function actualizarEstado(db, id, estado) {
  await db.query('UPDATE solicitudes SET estado = $2 WHERE id = $1', [id, estado]);
}

// Descuenta solo si alcanza el stock; devuelve false si no alcanzó
async function descontarStock(db, productoId, cantidad) {
  const result = await db.query(
    'UPDATE productos SET stock = stock - $2 WHERE id = $1 AND stock >= $2',
    [productoId, cantidad]
  );
  return result.rowCount === 1;
}

async function devolverStock(db, productoId, cantidad) {
  await db.query('UPDATE productos SET stock = stock + $2 WHERE id = $1', [productoId, cantidad]);
}

module.exports = {
  conTransaccion,
  listar,
  buscarPorId,
  bloquearPorId,
  listarDetalle,
  obtenerProductosActivos,
  insertarSolicitud,
  insertarDetalle,
  actualizarEstado,
  marcarPagada,
  descontarStock,
  devolverStock
};
