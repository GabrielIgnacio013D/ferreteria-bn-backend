const bcrypt = require('bcryptjs');
const usuariosRepository = require('../repositories/usuarios.repository');
const { ErrorNegocio } = require('./auth.service');

const RONDAS = Number(process.env.BCRYPT_ROUNDS || 10);
const ROLES = ['ADMIN', 'CLIENTE'];
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarNombre(valor) {
  const nombre = String(valor || '').trim();
  if (nombre.length < 1 || nombre.length > 100) {
    throw new ErrorNegocio(400, 'El nombre es obligatorio (máximo 100 caracteres)');
  }
  return nombre;
}

function validarCorreo(valor) {
  const correo = String(valor || '').trim().toLowerCase();
  if (!REGEX_CORREO.test(correo) || correo.length > 150) {
    throw new ErrorNegocio(400, 'El correo no es válido');
  }
  return correo;
}

function validarRol(valor) {
  const rol = String(valor || '').trim().toUpperCase();
  if (!ROLES.includes(rol)) {
    throw new ErrorNegocio(400, 'El rol debe ser ADMIN o CLIENTE');
  }
  return rol;
}

function parsearId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorNegocio(400, 'El id debe ser un entero positivo');
  }
  return id;
}

async function listar() {
  return usuariosRepository.listar();
}

async function obtener(idParam) {
  const usuario = await usuariosRepository.obtener(parsearId(idParam));
  if (!usuario) throw new ErrorNegocio(404, 'Usuario no encontrado');
  return usuario;
}

// Un administrador crea una cuenta y elige su rol (por defecto CLIENTE)
async function crear(datos) {
  const nombre = validarNombre(datos.nombre);
  const correo = validarCorreo(datos.correo);
  const rol = validarRol(datos.rol || 'CLIENTE');
  const password = typeof datos.password === 'string' ? datos.password : '';
  if (password.length < 8 || password.length > 72) {
    throw new ErrorNegocio(400, 'La contraseña debe tener entre 8 y 72 caracteres');
  }
  if (await usuariosRepository.buscarPorCorreo(correo)) {
    throw new ErrorNegocio(409, 'El correo ya está registrado');
  }
  const passwordHash = await bcrypt.hash(password, RONDAS);
  try {
    const creado = await usuariosRepository.crear({ nombre, correo, passwordHash, rolNombre: rol });
    return usuariosRepository.obtener(creado.id);
  } catch (err) {
    if (err.code === '23505') throw new ErrorNegocio(409, 'El correo ya está registrado');
    throw err;
  }
}

// Reemplaza nombre, correo, rol y estado. La contraseña solo cambia si se envía el campo password.
async function actualizar(idParam, datos, actor) {
  const id = parsearId(idParam);
  const existente = await usuariosRepository.obtener(id);
  if (!existente) throw new ErrorNegocio(404, 'Usuario no encontrado');

  const nombre = validarNombre(datos.nombre);
  const correo = validarCorreo(datos.correo);
  const rol = validarRol(datos.rol);
  const activo = typeof datos.activo === 'boolean' ? datos.activo : existente.activo;

  let passwordHash = null;
  if (typeof datos.password === 'string' && datos.password !== '') {
    if (datos.password.length < 8 || datos.password.length > 72) {
      throw new ErrorNegocio(400, 'La contraseña debe tener entre 8 y 72 caracteres');
    }
    passwordHash = await bcrypt.hash(datos.password, RONDAS);
  }

  // Evita que el administrador se quite el acceso a sí mismo
  if (id === actor.id && (!activo || rol !== existente.rol)) {
    throw new ErrorNegocio(400, 'No puedes desactivar tu cuenta ni cambiar tu propio rol');
  }
  const otro = await usuariosRepository.buscarPorCorreo(correo);
  if (otro && otro.id !== id) throw new ErrorNegocio(409, 'El correo ya está registrado');

  try {
    await usuariosRepository.actualizar(id, { nombre, correo, rolNombre: rol, activo, passwordHash });
  } catch (err) {
    if (err.code === '23505') throw new ErrorNegocio(409, 'El correo ya está registrado');
    throw err;
  }
  return usuariosRepository.obtener(id);
}

// "Eliminar" = desactivar: se conserva el historial de solicitudes del usuario
async function desactivar(idParam, actor) {
  const id = parsearId(idParam);
  if (id === actor.id) throw new ErrorNegocio(400, 'No puedes desactivar tu propia cuenta');
  const existente = await usuariosRepository.obtener(id);
  if (!existente) throw new ErrorNegocio(404, 'Usuario no encontrado');
  await usuariosRepository.desactivar(id);
}

module.exports = { listar, obtener, crear, actualizar, desactivar };
