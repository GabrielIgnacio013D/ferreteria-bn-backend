const coberturaService = require('../services/cobertura.service');
const responderError = require('./responderError');

// Sin parámetros devuelve la zona de despacho; con lat y lng indica si ese punto está dentro
function consultar(req, res) {
  try {
    const { lat, lng } = req.query;
    if (lat === undefined && lng === undefined) return res.status(200).json(coberturaService.zona());
    return res.status(200).json({ ...coberturaService.zona(), ...coberturaService.evaluar(lat, lng) });
  } catch (err) {
    return responderError(err, res, 'cobertura');
  }
}

module.exports = { consultar };
