const categoriasRepository = require('../repositories/categorias.repository');
const { ErrorNegocio } = require('./auth.service');

function parsearId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorNegocio(400, 'El id debe ser un entero positivo');
  }
  return id;
}

function validarNombre(valor) {
  const nombre = String(valor || '').trim();
  if (nombre.length < 1 || nombre.length > 80) {
    throw new ErrorNegocio(400, 'El nombre es obligatorio (máximo 80 caracteres)');
  }
  return nombre;
}

function validarDescripcion(valor) {
  if (valor === undefined || valor === null) return null;
  const descripcion = String(valor).trim();
  if (descripcion.length > 255) {
    throw new ErrorNegocio(400, 'La descripción admite como máximo 255 caracteres');
  }
  return descripcion === '' ? null : descripcion;
}

// Subcategorías de un solo nivel: el padre debe existir y ser una categoría raíz
async function validarPadre(valor, idPropio) {
  if (valor === undefined || valor === null || valor === '') return null;
  const padreId = Number(valor);
  if (!Number.isInteger(padreId) || padreId <= 0) {
    throw new ErrorNegocio(400, 'La categoría padre debe ser un id entero positivo');
  }
  if (idPropio !== undefined && padreId === idPropio) {
    throw new ErrorNegocio(400, 'Una categoría no puede ser su propia subcategoría');
  }
  const padre = await categoriasRepository.buscarPorId(padreId);
  if (!padre) throw new ErrorNegocio(404, 'La categoría padre no existe');
  if (padre.padre_id !== null) {
    throw new ErrorNegocio(400, 'Solo se admite un nivel de subcategorías');
  }
  if (idPropio !== undefined && (await categoriasRepository.contarHijas(idPropio)) > 0) {
    throw new ErrorNegocio(409, 'Una categoría con subcategorías no puede pasar a ser subcategoría');
  }
  return padreId;
}

async function listar() {
  return categoriasRepository.listar();
}

async function obtener(idParam) {
  const categoria = await categoriasRepository.buscarPorId(parsearId(idParam));
  if (!categoria) throw new ErrorNegocio(404, 'Categoría no encontrada');
  return categoria;
}

async function crear(datos) {
  const nombre = validarNombre(datos.nombre);
  const descripcion = validarDescripcion(datos.descripcion);
  const padreId = await validarPadre(datos.padre_id);
  try {
    const creada = await categoriasRepository.crear({ nombre, descripcion, padreId });
    return categoriasRepository.buscarPorId(creada.id);
  } catch (err) {
    if (err.code === '23505') throw new ErrorNegocio(409, 'Ya existe una categoría con ese nombre');
    throw err;
  }
}

async function actualizar(idParam, datos) {
  const id = parsearId(idParam);
  if (!(await categoriasRepository.buscarPorId(id))) throw new ErrorNegocio(404, 'Categoría no encontrada');
  const nombre = validarNombre(datos.nombre);
  const descripcion = validarDescripcion(datos.descripcion);
  const padreId = datos.padre_id === undefined ? (await categoriasRepository.buscarPorId(id)).padre_id : await validarPadre(datos.padre_id, id);
  try {
    await categoriasRepository.actualizar(id, { nombre, descripcion, padreId });
  } catch (err) {
    if (err.code === '23505') throw new ErrorNegocio(409, 'Ya existe una categoría con ese nombre');
    throw err;
  }
  return categoriasRepository.buscarPorId(id);
}

// La base impide borrar una categoría con productos (ON DELETE RESTRICT): se traduce a un 409 claro
async function eliminar(idParam) {
  const id = parsearId(idParam);
  if (!(await categoriasRepository.buscarPorId(id))) throw new ErrorNegocio(404, 'Categoría no encontrada');
  try {
    await categoriasRepository.eliminar(id);
  } catch (err) {
    if ((err.code === '23503' || err.code === '23001')) {
      throw new ErrorNegocio(409, 'No se puede eliminar: la categoría tiene productos o subcategorías asociados');
    }
    throw err;
  }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
