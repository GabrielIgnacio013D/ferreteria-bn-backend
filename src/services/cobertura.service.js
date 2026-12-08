const { ErrorNegocio } = require('./auth.service');

// Zona de despacho: círculo de RADIO km alrededor de la tienda (La Serena). Configurable con variables de entorno.
const TIENDA = {
  nombre: process.env.TIENDA_NOMBRE || 'Ferretería Los Maestros',
  direccion: process.env.TIENDA_DIRECCION || 'Centro de La Serena',
  latitud: Number(process.env.TIENDA_LAT || -29.9027),
  longitud: Number(process.env.TIENDA_LNG || -71.2519)
};
const radioKm = () => Number(process.env.COBERTURA_RADIO_KM || 10);

const aRadianes = (grados) => (grados * Math.PI) / 180;

// Distancia en km entre dos puntos (fórmula de Haversine)
function distanciaKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = aRadianes(lat2 - lat1);
  const dLng = aRadianes(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(aRadianes(lat1)) * Math.cos(aRadianes(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function aNumero(valor) {
  if (typeof valor === 'string' && valor.trim() !== '') return Number(valor);
  return valor;
}

function parsearCoordenadas(lat, lng) {
  const latitud = aNumero(lat);
  const longitud = aNumero(lng);
  if (typeof latitud !== 'number' || typeof longitud !== 'number' || !Number.isFinite(latitud) || !Number.isFinite(longitud)) {
    throw new ErrorNegocio(400, 'Indica la latitud y la longitud como números');
  }
  if (latitud < -90 || latitud > 90 || longitud < -180 || longitud > 180) {
    throw new ErrorNegocio(400, 'Las coordenadas están fuera de rango');
  }
  return { latitud, longitud };
}

function zona() {
  return { tienda: TIENDA, radio_km: radioKm() };
}

function evaluar(lat, lng) {
  const { latitud, longitud } = parsearCoordenadas(lat, lng);
  const distancia = distanciaKm(TIENDA.latitud, TIENDA.longitud, latitud, longitud);
  return {
    dentro: distancia <= radioKm(),
    distancia_km: Math.round(distancia * 10) / 10,
    radio_km: radioKm()
  };
}

module.exports = { zona, evaluar, parsearCoordenadas, distanciaKm };
