const productosRepository = require('../repositories/productos.repository');
const categoriasRepository = require('../repositories/categorias.repository');
const { ErrorNegocio } = require('./auth.service');

function parsearId(valor, nombre = 'id') {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorNegocio(400, `El ${nombre} debe ser un entero positivo`);
  }
  return id;
}

// Acepta un número entero o un texto numérico ("12"); rechaza vacíos, decimales y otros tipos
function aEntero(valor, mensaje) {
  const esNumero = typeof valor === 'number' && Number.isInteger(valor) && valor >= 0;
  const esTexto = typeof valor === 'string' && /^\d+$/.test(valor.trim());
  if (!esNumero && !esTexto) throw new ErrorNegocio(400, mensaje);
  return Number(valor);
}

function validarProducto(datos) {
  const nombre = String(datos.nombre || '').trim();
  if (nombre.length < 1 || nombre.length > 120) {
    throw new ErrorNegocio(400, 'El nombre es obligatorio (máximo 120 caracteres)');
  }
  const descripcion = datos.descripcion == null ? null : String(datos.descripcion).trim() || null;
  const precio = aEntero(datos.precio, 'El precio debe ser un entero mayor que 0');
  if (precio <= 0) throw new ErrorNegocio(400, 'El precio debe ser un entero mayor que 0');
  const stock = aEntero(datos.stock, 'El stock debe ser un entero mayor o igual a 0');
  const stockCritico =
    datos.stock_critico == null || datos.stock_critico === ''
      ? 5
      : aEntero(datos.stock_critico, 'El stock crítico debe ser un entero mayor o igual a 0');
  const imagenUrl = datos.imagen_url == null ? null : String(datos.imagen_url).trim() || null;
  if (imagenUrl && imagenUrl.length > 255) {
    throw new ErrorNegocio(400, 'La URL de la imagen admite como máximo 255 caracteres');
  }
  const categoriaId = aEntero(datos.categoria_id, 'La categoría es obligatoria (categoria_id)');
  // Si no viene, el producto queda fuera de oferta; si viene, debe ser true o false
  if (datos.oferta != null && typeof datos.oferta !== 'boolean') {
    throw new ErrorNegocio(400, 'El campo oferta debe ser verdadero o falso');
  }
  const oferta = datos.oferta === true;
  return { nombre, descripcion, precio, stock, stockCritico, imagenUrl, categoriaId, oferta };
}

async function exigirCategoria(categoriaId) {
  if (!(await categoriasRepository.buscarPorId(categoriaId))) {
    throw new ErrorNegocio(400, 'La categoría indicada no existe');
  }
}

async function listar() {
  return productosRepository.listar();
}

async function obtener(idParam) {
  const producto = await productosRepository.buscarPorId(parsearId(idParam));
  if (!producto) throw new ErrorNegocio(404, 'Producto no encontrado');
  return producto;
}

async function crear(datos) {
  const producto = validarProducto(datos);
  await exigirCategoria(producto.categoriaId);
  const creado = await productosRepository.crear(producto);
  return productosRepository.buscarPorId(creado.id);
}

async function actualizar(idParam, datos) {
  const id = parsearId(idParam);
  if (!(await productosRepository.buscarPorId(id))) throw new ErrorNegocio(404, 'Producto no encontrado');
  const producto = validarProducto(datos);
  await exigirCategoria(producto.categoriaId);
  await productosRepository.actualizar(id, producto);
  return productosRepository.buscarPorId(id);
}

// Reposición rápida de inventario (pantalla de ítems críticos)
async function actualizarStock(idParam, datos) {
  const id = parsearId(idParam);
  if (!(await productosRepository.buscarPorId(id))) throw new ErrorNegocio(404, 'Producto no encontrado');
  const stock = aEntero(datos.stock, 'El stock debe ser un entero mayor o igual a 0');
  await productosRepository.actualizarStock(id, stock);
  return productosRepository.buscarPorId(id);
}

async function desactivar(idParam) {
  const id = parsearId(idParam);
  if (!(await productosRepository.buscarPorId(id))) throw new ErrorNegocio(404, 'Producto no encontrado');
  await productosRepository.desactivar(id);
}

module.exports = { listar, obtener, crear, actualizar, actualizarStock, desactivar };
