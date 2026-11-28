const productosService = require('../services/productos.service');
const responderError = require('./responderError');

async function listar(req, res) {
  try {
    res.status(200).json(await productosService.listar());
  } catch (err) {
    responderError(err, res, 'productos');
  }
}

async function detalle(req, res) {
  try {
    res.status(200).json(await productosService.obtener(req.params.id));
  } catch (err) {
    responderError(err, res, 'productos');
  }
}

async function crear(req, res) {
  try {
    res.status(201).json(await productosService.crear(req.body || {}));
  } catch (err) {
    responderError(err, res, 'productos');
  }
}

async function actualizar(req, res) {
  try {
    res.status(200).json(await productosService.actualizar(req.params.id, req.body || {}));
  } catch (err) {
    responderError(err, res, 'productos');
  }
}

async function actualizarStock(req, res) {
  try {
    res.status(200).json(await productosService.actualizarStock(req.params.id, req.body || {}));
  } catch (err) {
    responderError(err, res, 'productos');
  }
}

async function desactivar(req, res) {
  try {
    await productosService.desactivar(req.params.id);
    res.status(204).send();
  } catch (err) {
    responderError(err, res, 'productos');
  }
}

module.exports = { listar, detalle, crear, actualizar, actualizarStock, desactivar };
