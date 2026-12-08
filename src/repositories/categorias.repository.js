const pool = require('../config/db');

// "productos" cuenta solo los productos activos de la categoría; padre_id enlaza una subcategoría con su categoría
const SELECT_CATEGORIA = `
  SELECT c.id, c.nombre, c.descripcion, c.padre_id, pa.nombre AS padre_nombre,
         COUNT(p.id) FILTER (WHERE p.activo)::int AS productos
  FROM categorias c
  LEFT JOIN categorias pa ON pa.id = c.padre_id
  LEFT JOIN productos p ON p.categoria_id = c.id
`;

async function listar() {
  const result = await pool.query(`${SELECT_CATEGORIA} GROUP BY c.id, pa.nombre ORDER BY c.id`);
  return result.rows;
}

async function buscarPorId(id) {
  const result = await pool.query(`${SELECT_CATEGORIA} WHERE c.id = $1 GROUP BY c.id, pa.nombre`, [id]);
  return result.rows[0] || null;
}

async function contarHijas(id) {
  const result = await pool.query('SELECT COUNT(*)::int AS total FROM categorias WHERE padre_id = $1', [id]);
  return result.rows[0].total;
}

async function crear({ nombre, descripcion, padreId }) {
  const result = await pool.query(
    'INSERT INTO categorias (nombre, descripcion, padre_id) VALUES ($1, $2, $3) RETURNING id',
    [nombre, descripcion, padreId]
  );
  return result.rows[0];
}

async function actualizar(id, { nombre, descripcion, padreId }) {
  await pool.query('UPDATE categorias SET nombre = $2, descripcion = $3, padre_id = $4 WHERE id = $1', [
    id,
    nombre,
    descripcion,
    padreId
  ]);
}

async function eliminar(id) {
  await pool.query('DELETE FROM categorias WHERE id = $1', [id]);
}

module.exports = { listar, buscarPorId, contarHijas, crear, actualizar, eliminar };
