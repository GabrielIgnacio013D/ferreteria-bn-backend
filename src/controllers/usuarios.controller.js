const usuariosService = require('../services/usuarios.service');

function responderError(err, res) {
  if (err && err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('Error inesperado en usuarios:', err.message);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

async function listar(req, res) {
  try {
    res.status(200).json(await usuariosService.listar());
  } catch (err) {
    responderError(err, res);
  }
}

async function obtener(req, res) {
  try {
    res.status(200).json(await usuariosService.obtener(req.params.id));
  } catch (err) {
    responderError(err, res);
  }
}

async function crear(req, res) {
  try {
    res.status(201).json(await usuariosService.crear(req.body || {}));
  } catch (err) {
    responderError(err, res);
  }
}

async function actualizar(req, res) {
  try {
    res.status(200).json(await usuariosService.actualizar(req.params.id, req.body || {}, req.usuario));
  } catch (err) {
    responderError(err, res);
  }
}

async function desactivar(req, res) {
  try {
    await usuariosService.desactivar(req.params.id, req.usuario);
    res.status(204).send();
  } catch (err) {
    responderError(err, res);
  }
}

module.exports = { listar, obtener, crear, actualizar, desactivar };
