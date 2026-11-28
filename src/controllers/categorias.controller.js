const categoriasService = require('../services/categorias.service');
const responderError = require('./responderError');

async function listar(req, res) {
  try {
    res.status(200).json(await categoriasService.listar());
  } catch (err) {
    responderError(err, res, 'categorías');
  }
}

async function obtener(req, res) {
  try {
    res.status(200).json(await categoriasService.obtener(req.params.id));
  } catch (err) {
    responderError(err, res, 'categorías');
  }
}

async function crear(req, res) {
  try {
    res.status(201).json(await categoriasService.crear(req.body || {}));
  } catch (err) {
    responderError(err, res, 'categorías');
  }
}

async function actualizar(req, res) {
  try {
    res.status(200).json(await categoriasService.actualizar(req.params.id, req.body || {}));
  } catch (err) {
    responderError(err, res, 'categorías');
  }
}

async function eliminar(req, res) {
  try {
    await categoriasService.eliminar(req.params.id);
    res.status(204).send();
  } catch (err) {
    responderError(err, res, 'categorías');
  }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
