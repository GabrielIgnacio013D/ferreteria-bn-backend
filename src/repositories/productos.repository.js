const pool = require('../config/db');

const SELECT_PRODUCTO = `
  SELECT p.id, p.nombre, p.descripcion, p.precio, p.stock, p.stock_critico, p.imagen_url,
         p.oferta, p.categoria_id, c.nombre AS categoria
  FROM productos p
  JOIN categorias c ON c.id = p.categoria_id
  WHERE p.activo = TRUE
`;

async function listar() {
  const result = await pool.query(`${SELECT_PRODUCTO} ORDER BY p.id`);
  return result.rows;
}

async function buscarPorId(id) {
  const result = await pool.query(`${SELECT_PRODUCTO} AND p.id = $1`, [id]);
  return result.rows[0] || null;
}

async function crear({ nombre, descripcion, precio, stock, stockCritico, imagenUrl, categoriaId, oferta }) {
  const result = await pool.query(
    `INSERT INTO productos (nombre, descripcion, precio, stock, stock_critico, imagen_url, categoria_id, oferta)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [nombre, descripcion, precio, stock, stockCritico, imagenUrl, categoriaId, oferta]
  );
  return result.rows[0];
}

async function actualizar(id, { nombre, descripcion, precio, stock, stockCritico, imagenUrl, categoriaId, oferta }) {
  await pool.query(
    `UPDATE productos
     SET nombre = $2, descripcion = $3, precio = $4, stock = $5, stock_critico = $6,
         imagen_url = $7, categoria_id = $8, oferta = $9
     WHERE id = $1`,
    [id, nombre, descripcion, precio, stock, stockCritico, imagenUrl, categoriaId, oferta]
  );
}

async function actualizarStock(id, stock) {
  await pool.query('UPDATE productos SET stock = $2 WHERE id = $1', [id, stock]);
}

// "Eliminar" = desactivar: los productos ya vendidos siguen existiendo en el historial de solicitudes
async function desactivar(id) {
  await pool.query('UPDATE productos SET activo = FALSE WHERE id = $1', [id]);
}

module.exports = { listar, buscarPorId, crear, actualizar, actualizarStock, desactivar };
