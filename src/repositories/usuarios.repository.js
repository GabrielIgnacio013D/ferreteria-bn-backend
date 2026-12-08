const pool = require('../config/db');

const CAMPOS_EXTRA = 'u.telefono, u.direccion, u.cuenta_corriente, u.limite_credito';

const SELECT_USUARIO = `
  SELECT u.id, u.nombre, u.correo, u.password_hash, u.activo, r.nombre AS rol, ${CAMPOS_EXTRA}
  FROM usuarios u
  JOIN roles r ON r.id = u.rol_id
`;

// Versión pública: nunca incluye el hash de la contraseña
const SELECT_PUBLICO = `
  SELECT u.id, u.nombre, u.correo, u.activo, r.nombre AS rol, u.creado_en, ${CAMPOS_EXTRA}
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

async function crear({ nombre, correo, passwordHash, rolNombre, cuentaCorriente = false, limiteCredito = 0 }) {
  const result = await pool.query(
    `INSERT INTO usuarios (nombre, correo, password_hash, rol_id, cuenta_corriente, limite_credito)
     VALUES ($1, $2, $3, (SELECT id FROM roles WHERE nombre = $4), $5, $6)
     RETURNING id, nombre, correo`,
    [nombre, correo, passwordHash, rolNombre, cuentaCorriente, limiteCredito]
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

async function actualizar(id, { nombre, correo, rolNombre, activo, passwordHash, cuentaCorriente, limiteCredito }) {
  await pool.query(
    `UPDATE usuarios
     SET nombre = $2, correo = $3, rol_id = (SELECT id FROM roles WHERE nombre = $4), activo = $5,
         password_hash = COALESCE($6, password_hash), cuenta_corriente = $7, limite_credito = $8
     WHERE id = $1`,
    [id, nombre, correo, rolNombre, activo, passwordHash ?? null, cuentaCorriente, limiteCredito]
  );
}

// El propio usuario edita solo sus datos personales (nunca rol, correo ni cuenta corriente)
async function actualizarPerfil(id, { nombre, telefono, direccion }) {
  await pool.query('UPDATE usuarios SET nombre = $2, telefono = $3, direccion = $4 WHERE id = $1', [
    id,
    nombre,
    telefono,
    direccion
  ]);
}

async function desactivar(id) {
  await pool.query('UPDATE usuarios SET activo = FALSE WHERE id = $1', [id]);
}

module.exports = { buscarPorCorreo, buscarPorId, crear, listar, obtener, actualizar, actualizarPerfil, desactivar };
