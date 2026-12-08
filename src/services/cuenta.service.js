const cuentaRepository = require('../repositories/cuenta.repository');
const usuariosRepository = require('../repositories/usuarios.repository');
const { ErrorNegocio } = require('./auth.service');

function parsearId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ErrorNegocio(400, 'El id debe ser un entero positivo');
  return id;
}

async function resumen(usuarioId) {
  const usuario = await usuariosRepository.obtener(usuarioId);
  if (!usuario) throw new ErrorNegocio(404, 'Usuario no encontrado');
  const saldo = await cuentaRepository.saldoPendiente(usuarioId);
  const pedidos = await cuentaRepository.pedidosCuenta(usuarioId);
  return {
    usuario: { id: usuario.id, nombre: usuario.nombre },
    habilitada: usuario.cuenta_corriente,
    limite_credito: usuario.limite_credito,
    saldo_pendiente: saldo,
    disponible: Math.max(usuario.limite_credito - saldo, 0),
    pedidos
  };
}

// Cada cliente ve solo su cuenta (el id sale del token)
const resumenPropio = (actor) => resumen(actor.id);

// El personal (ADMIN y VENDEDOR) consulta la cuenta de un cliente
const resumenDe = (idParam) => resumen(parsearId(idParam));

const listar = () => cuentaRepository.listarCuentas();

module.exports = { resumenPropio, resumenDe, listar };
