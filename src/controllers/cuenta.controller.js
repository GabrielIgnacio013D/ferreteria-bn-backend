const cuentaService = require('../services/cuenta.service');
const responderError = require('./responderError');

async function propia(req, res) {
  try {
    res.status(200).json(await cuentaService.resumenPropio(req.usuario));
  } catch (err) {
    responderError(err, res, 'cuenta-corriente');
  }
}

async function listar(req, res) {
  try {
    res.status(200).json(await cuentaService.listar());
  } catch (err) {
    responderError(err, res, 'cuenta-corriente');
  }
}

async function detalle(req, res) {
  try {
    res.status(200).json(await cuentaService.resumenDe(req.params.usuarioId));
  } catch (err) {
    responderError(err, res, 'cuenta-corriente');
  }
}

module.exports = { propia, listar, detalle };
