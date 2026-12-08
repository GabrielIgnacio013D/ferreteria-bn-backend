const pool = require('../config/db');

// Bloquea la fila del cliente durante la transacción para que dos compras no superen juntas su límite
async function bloquearCuenta(db, usuarioId) {
  const result = await db.query(
    'SELECT id, cuenta_corriente, limite_credito FROM usuarios WHERE id = $1 FOR UPDATE',
    [usuarioId]
  );
  return result.rows[0] || null;
}

// Saldo pendiente = solicitudes a cuenta corriente, no canceladas y aún sin pagar
async function saldoPendiente(usuarioId, db = pool) {
  const result = await db.query(
    `SELECT COALESCE(SUM(total), 0)::int AS saldo
     FROM solicitudes
     WHERE usuario_id = $1 AND forma_pago = 'CUENTA_CORRIENTE' AND pagada = FALSE AND estado <> 'CANCELADA'`,
    [usuarioId]
  );
  return result.rows[0].saldo;
}

async function pedidosCuenta(usuarioId) {
  const result = await pool.query(
    `SELECT id, estado, total, pagada, creado_en
     FROM solicitudes
     WHERE usuario_id = $1 AND forma_pago = 'CUENTA_CORRIENTE'
     ORDER BY id DESC`,
    [usuarioId]
  );
  return result.rows;
}

async function listarCuentas() {
  const result = await pool.query(
    `SELECT u.id, u.nombre, u.correo, u.limite_credito,
            COALESCE(SUM(s.total) FILTER (
              WHERE s.forma_pago = 'CUENTA_CORRIENTE' AND s.pagada = FALSE AND s.estado <> 'CANCELADA'
            ), 0)::int AS saldo_pendiente
     FROM usuarios u
     LEFT JOIN solicitudes s ON s.usuario_id = u.id
     WHERE u.cuenta_corriente = TRUE AND u.activo = TRUE
     GROUP BY u.id
     ORDER BY u.id`
  );
  return result.rows;
}

module.exports = { bloquearCuenta, saldoPendiente, pedidosCuenta, listarCuentas };
