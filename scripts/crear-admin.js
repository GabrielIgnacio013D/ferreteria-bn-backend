// Crea (o promueve) una cuenta ADMIN. La contraseña se lee de la variable ADMIN_PASSWORD.
// Uso: ADMIN_PASSWORD='...' npm run crear-admin -- admin@ferreteria.cl "Administrador BN"
const bcrypt = require('bcryptjs');
const pool = require('../src/config/db');

async function main() {
  const [correoArg, nombreArg] = process.argv.slice(2);
  const password = process.env.ADMIN_PASSWORD || '';
  if (!correoArg || !nombreArg || password.length < 8 || password.length > 72) {
    console.error('Uso: ADMIN_PASSWORD=<8 a 72 caracteres> npm run crear-admin -- <correo> "<nombre>"');
    process.exit(1);
  }
  const hash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS || 10));
  const result = await pool.query(
    `INSERT INTO usuarios (nombre, correo, password_hash, rol_id)
     VALUES ($1, $2, $3, (SELECT id FROM roles WHERE nombre = 'ADMIN'))
     ON CONFLICT (correo) DO UPDATE
       SET rol_id = (SELECT id FROM roles WHERE nombre = 'ADMIN'),
           activo = TRUE,
           password_hash = EXCLUDED.password_hash
     RETURNING id, correo`,
    [nombreArg.trim(), correoArg.trim().toLowerCase(), hash]
  );
  console.log(`Administrador listo: id ${result.rows[0].id}, correo ${result.rows[0].correo}`);
  await pool.end();
}

main().catch((err) => {
  console.error('No se pudo crear el administrador:', err.message);
  process.exit(1);
});
