const reportesRepository = require('../repositories/reportes.repository');
const { ErrorNegocio } = require('./auth.service');

const criticos = () => reportesRepository.productosCriticos();

function masVendidos(limiteParam) {
  let limite = 10;
  if (limiteParam !== undefined) {
    limite = Number(limiteParam);
    if (!Number.isInteger(limite) || limite < 1 || limite > 100) {
      throw new ErrorNegocio(400, 'El límite debe ser un entero entre 1 y 100');
    }
  }
  return reportesRepository.masVendidos(limite);
}

const comprasPorCliente = () => reportesRepository.comprasPorCliente();

module.exports = { criticos, masVendidos, comprasPorCliente };
