const pool = require('../config/db');

const SELECT_USUARIO = `
  SELECT u.id, u.nombre, u.correo, u.password_hash, u.activo, r.nombre AS rol
  FROM usuarios u
  JOIN roles r ON r.id = u.rol_id
`;

// Versión pública: nunca incluye el hash de la contraseña
const SELECT_PUBLICO = `
  SELECT u.id, u.nombre, u.correo, u.activo, r.nombre AS rol, u.creado_en
  FROM usuarios u
  JOIN roles r ON r.id = u.rol_id
`;

async function buscarPorCorreo(correo) {
  const result = await pool.query(`${SELECT_USUARIO} WHERE u.correo = $1`, [correo]);
  return result.rows[0] || null;
}

async function buscarPorId(id) {
  const result = await pool.query(`${SELECT_USUARIO} WHERE u.id = $1`, [id]);
  return result.rows[0] || null;
}

async function crear({ nombre, correo, passwordHash, rolNombre }) {
  const result = await pool.query(
    `INSERT INTO usuarios (nombre, correo, password_hash, rol_id)
     VALUES ($1, $2, $3, (SELECT id FROM roles WHERE nombre = $4))
     RETURNING id, nombre, correo`,
    [nombre, correo, passwordHash, rolNombre]
  );
  return result.rows[0];
}

async function listar() {
  const result = await pool.query(`${SELECT_PUBLICO} ORDER BY u.id`);
  return result.rows;
}

async function obtener(id) {
  const result = await pool.query(`${SELECT_PUBLICO} WHERE u.id = $1`, [id]);
  return result.rows[0] || null;
}

async function actualizar(id, { nombre, correo, rolNombre, activo, passwordHash }) {
  await pool.query(
    `UPDATE usuarios
     SET nombre = $2, correo = $3, rol_id = (SELECT id FROM roles WHERE nombre = $4), activo = $5,
         password_hash = COALESCE($6, password_hash)
     WHERE id = $1`,
    [id, nombre, correo, rolNombre, activo, passwordHash ?? null]
  );
}

async function desactivar(id) {
  await pool.query('UPDATE usuarios SET activo = FALSE WHERE id = $1', [id]);
}

module.exports = { buscarPorCorreo, buscarPorId, crear, listar, obtener, actualizar, desactivar };
