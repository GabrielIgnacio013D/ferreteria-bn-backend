// Traduce un error del servicio a una respuesta HTTP.
// Los errores de negocio (ErrorNegocio) traen su propio estado; cualquier otro es un 500 genérico.
function responderError(err, res, contexto) {
  if (err && err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(`Error inesperado en ${contexto}:`, err && err.message);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = responderError;
