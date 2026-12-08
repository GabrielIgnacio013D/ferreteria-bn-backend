const reportesService = require('../services/reportes.service');
const responderError = require('./responderError');

function manejar(funcion) {
  return async (req, res) => {
    try {
      res.status(200).json(await funcion(req));
    } catch (err) {
      responderError(err, res, 'reportes');
    }
  };
}

module.exports = {
  criticos: manejar(() => reportesService.criticos()),
  masVendidos: manejar((req) => reportesService.masVendidos(req.query.limite)),
  comprasPorCliente: manejar(() => reportesService.comprasPorCliente())
};
