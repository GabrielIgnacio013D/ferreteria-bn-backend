const pool = require('../config/db');

// "productos" cuenta solo los productos activos de la categoría
const SELECT_CATEGORIA = `
  SELECT c.id, c.nombre, c.descripcion,
         COUNT(p.id) FILTER (WHERE p.activo)::int AS productos
  FROM categorias c
  LEFT JOIN productos p ON p.categoria_id = c.id
`;

async function listar() {
  const result = await pool.query(`${SELECT_CATEGORIA} GROUP BY c.id ORDER BY c.id`);
  return result.rows;
}

async function buscarPorId(id) {
  const result = await pool.query(`${SELECT_CATEGORIA} WHERE c.id = $1 GROUP BY c.id`, [id]);
  return result.rows[0] || null;
}

async function crear({ nombre, descripcion }) {
  const result = await pool.query(
    'INSERT INTO categorias (nombre, descripcion) VALUES ($1, $2) RETURNING id',
    [nombre, descripcion]
  );
  return result.rows[0];
}

async function actualizar(id, { nombre, descripcion }) {
  await pool.query('UPDATE categorias SET nombre = $2, descripcion = $3 WHERE id = $1', [id, nombre, descripcion]);
}

async function eliminar(id) {
  await pool.query('DELETE FROM categorias WHERE id = $1', [id]);
}

module.exports = { listar, buscarPorId, crear, actualizar, eliminar };
