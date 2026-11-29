/**
 * Dirección para domicilios en un pueblo sin nomenclatura:
 *   barrio + cómo llegar (punto de referencia) + ubicación GPS opcional.
 */
function errorDireccion(mensaje) {
  const error = new Error(mensaje);
  error.status = 400;
  return error;
}

export function limpiarDireccion(direccion = {}) {
  // Compatibilidad con pedidos enviados por la versión anterior (detalle + indicaciones).
  const legado = [direccion?.detalle, direccion?.indicaciones].map(v => String(v || '').trim()).filter(Boolean).join(' · ');
  const barrio = String(direccion?.barrio || '').trim().slice(0, 80);
  const referencia = (String(direccion?.referencia || '').trim() || legado).slice(0, 300);
  if (!referencia) throw errorDireccion('Cuéntanos cómo llegar a tu casa (por ejemplo: casa verde de dos pisos, al lado de la tienda).');
  if (!barrio && !legado) throw errorDireccion('Escribe tu barrio para el domicilio.');

  const lat = Number(direccion?.ubicacion?.lat);
  const lng = Number(direccion?.ubicacion?.lng);
  const precision = Number(direccion?.ubicacion?.precisionM);
  const ubicacionValida = direccion?.ubicacion && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  return {
    barrio,
    referencia,
    ...(ubicacionValida ? { ubicacion: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), ...(Number.isFinite(precision) && precision >= 0 ? { precisionM: Math.round(precision) } : {}) } } : {})
  };
}
