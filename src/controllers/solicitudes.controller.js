const solicitudesService = require('../services/solicitudes.service');
const responderError = require('./responderError');

async function crear(req, res) {
  try {
    res.status(201).json(await solicitudesService.crear(req.body || {}, req.usuario));
  } catch (err) {
    responderError(err, res, 'solicitudes');
  }
}

async function listar(req, res) {
  try {
    res.status(200).json(await solicitudesService.listar(req.usuario, { estado: req.query.estado }));
  } catch (err) {
    responderError(err, res, 'solicitudes');
  }
}

async function obtener(req, res) {
  try {
    res.status(200).json(await solicitudesService.obtener(req.params.id, req.usuario));
  } catch (err) {
    responderError(err, res, 'solicitudes');
  }
}

async function cambiarEstado(req, res) {
  try {
    res.status(200).json(await solicitudesService.cambiarEstado(req.params.id, req.body || {}, req.usuario));
  } catch (err) {
    responderError(err, res, 'solicitudes');
  }
}

async function registrarPago(req, res) {
  try {
    res.status(200).json(await solicitudesService.registrarPago(req.params.id));
  } catch (err) {
    responderError(err, res, 'solicitudes');
  }
}

module.exports = { crear, listar, obtener, cambiarEstado, registrarPago };
