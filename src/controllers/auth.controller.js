const authService = require('../services/auth.service');
const usuariosService = require('../services/usuarios.service');

function responderError(err, res) {
  if (err && err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('Error inesperado en auth:', err.message);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

async function registrar(req, res) {
  try {
    const usuario = await authService.registrar(req.body || {});
    res.status(201).json(usuario);
  } catch (err) {
    responderError(err, res);
  }
}

async function login(req, res) {
  try {
    const resultado = await authService.iniciarSesion(req.body || {});
    res.status(200).json(resultado);
  } catch (err) {
    responderError(err, res);
  }
}

// El usuario sale del token validado, nunca de un id enviado por el cliente
async function perfil(req, res) {
  try {
    const u = await usuariosService.obtener(req.usuario.id);
    res.status(200).json({
      id: u.id,
      nombre: u.nombre,
      correo: u.correo,
      rol: u.rol,
      telefono: u.telefono,
      direccion: u.direccion,
      cuenta_corriente: u.cuenta_corriente,
      limite_credito: u.limite_credito
    });
  } catch (err) {
    responderError(err, res);
  }
}

// El usuario edita solo sus propios datos personales
async function actualizarPerfil(req, res) {
  try {
    const u = await usuariosService.actualizarPerfil(req.usuario, req.body || {});
    res.status(200).json({
      id: u.id,
      nombre: u.nombre,
      correo: u.correo,
      rol: u.rol,
      telefono: u.telefono,
      direccion: u.direccion,
      cuenta_corriente: u.cuenta_corriente,
      limite_credito: u.limite_credito
    });
  } catch (err) {
    responderError(err, res);
  }
}

module.exports = { registrar, login, perfil, actualizarPerfil };
