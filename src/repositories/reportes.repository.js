const pool = require('../config/db');

// Productos activos con stock igual o bajo su umbral de reposición
async function productosCriticos() {
  const result = await pool.query(
    `SELECT p.id, p.nombre, p.stock, p.stock_critico, c.nombre AS categoria
     FROM productos p
     JOIN categorias c ON c.id = p.categoria_id
     WHERE p.activo AND p.stock <= p.stock_critico
     ORDER BY (p.stock - p.stock_critico), p.id`
  );
  return result.rows;
}

// Unidades e ingresos por producto, sin contar solicitudes canceladas
async function masVendidos(limite) {
  const result = await pool.query(
    `SELECT p.id, p.nombre, SUM(d.cantidad)::int AS unidades, SUM(d.cantidad * d.precio_unitario)::int AS ingresos
     FROM detalle_solicitud d
     JOIN solicitudes s ON s.id = d.solicitud_id AND s.estado <> 'CANCELADA'
     JOIN productos p ON p.id = d.producto_id
     GROUP BY p.id
     ORDER BY unidades DESC, p.id
     LIMIT $1`,
    [limite]
  );
  return result.rows;
}

async function comprasPorCliente() {
  const result = await pool.query(
    `SELECT u.id, u.nombre, u.correo, COUNT(s.id)::int AS pedidos, COALESCE(SUM(s.total), 0)::int AS total_comprado
     FROM usuarios u
     JOIN solicitudes s ON s.usuario_id = u.id AND s.estado <> 'CANCELADA'
     GROUP BY u.id
     ORDER BY total_comprado DESC, u.id`
  );
  return result.rows;
}

module.exports = { productosCriticos, masVendidos, comprasPorCliente };
