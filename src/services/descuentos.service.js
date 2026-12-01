/* Descuentos: reglas de cálculo (sin base de datos, para poder probarlas solas).
   El precio final SIEMPRE se calcula en el servidor; el navegador solo lo muestra. */

const ZONA_HORARIA = '-05:00'; // Colombia (Nechí, Antioquia)
const FECHA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;
export const TIPOS = ['porcentaje', 'valor'];
export const ALCANCES = ['productos', 'categoria', 'todo'];
export const PORCENTAJE_MAXIMO = 90;

/* 'AAAA-MM-DD' → inicio o fin de ese día en hora de Colombia */
export function inicioDelDia(fecha) { return FECHA_VALIDA.test(fecha || '') ? new Date(`${fecha}T00:00:00.000${ZONA_HORARIA}`) : null; }
export function finDelDia(fecha) { return FECHA_VALIDA.test(fecha || '') ? new Date(`${fecha}T23:59:59.999${ZONA_HORARIA}`) : null; }

/* Precio con descuento. Los porcentajes se redondean a los $100 más cercanos (como se cobra en caja). */
export function precioConDescuento(precioCop, descuento) {
  const precio = Math.max(0, Number(precioCop) || 0);
  if (!descuento) return precio;
  if (descuento.tipo === 'porcentaje') return Math.max(0, Math.round((precio * (1 - descuento.valor / 100)) / 100) * 100);
  return Math.max(0, precio - descuento.valor);
}

export function estaVigente(descuento, ahora = new Date()) {
  if (!descuento?.activo) return false;
  if (descuento.inicio && new Date(descuento.inicio) > ahora) return false;
  if (descuento.fin && new Date(descuento.fin) < ahora) return false;
  return true;
}

const idDe = valor => String(valor?._id ?? valor ?? '');

export function aplicaA(descuento, producto) {
  if (descuento.alcance === 'todo') return true;
  if (descuento.alcance === 'categoria') return idDe(descuento.categoria) === idDe(producto.categoria);
  return (descuento.productos || []).some(id => idDe(id) === idDe(producto._id));
}

/* Si varios descuentos le sirven a un producto, se usa el que más ahorra. */
export function mejorDescuento(producto, descuentos, ahora = new Date()) {
  let mejor = null, mayorAhorro = 0;
  for (const descuento of descuentos || []) {
    if (!estaVigente(descuento, ahora) || !aplicaA(descuento, producto)) continue;
    const ahorro = producto.precioCop - precioConDescuento(producto.precioCop, descuento);
    if (ahorro > mayorAhorro) { mejor = descuento; mayorAhorro = ahorro; }
  }
  return mejor;
}

/* Lo único que ve la tienda pública de un descuento */
export function resumenPublico(descuento) {
  if (!descuento) return null;
  return { _id: idDe(descuento), nombre: descuento.nombre, tipo: descuento.tipo, valor: descuento.valor, fin: descuento.fin || null };
}

/* Revisa y limpia lo que envía el panel. Devuelve { datos } o { error } con un mensaje amigable. */
export function limpiarDescuento(cuerpo = {}, { parcial = false } = {}) {
  const datos = {};
  const tiene = campo => Object.prototype.hasOwnProperty.call(cuerpo, campo);

  if (!parcial || tiene('nombre')) {
    const nombre = String(cuerpo.nombre || '').trim();
    if (!nombre) return { error: 'Ponle un nombre al descuento, por ejemplo "Martes de matcha".' };
    if (nombre.length > 60) return { error: 'El nombre del descuento es muy largo. Usa máximo 60 letras.' };
    datos.nombre = nombre;
  }
  if (!parcial || tiene('tipo') || tiene('valor')) {
    if (!TIPOS.includes(cuerpo.tipo)) return { error: 'Elige si el descuento es un porcentaje (%) o un valor fijo en pesos.' };
    const valor = Number(cuerpo.valor);
    if (!Number.isFinite(valor) || valor <= 0) return { error: 'Escribe cuánto descuento quieres dar (un número mayor que cero).' };
    if (cuerpo.tipo === 'porcentaje' && (valor > PORCENTAJE_MAXIMO || !Number.isInteger(valor))) return { error: `El porcentaje debe ser un número entero entre 1 y ${PORCENTAJE_MAXIMO}.` };
    if (cuerpo.tipo === 'valor' && valor > 1_000_000) return { error: 'Ese valor de descuento es demasiado alto. Revísalo.' };
    datos.tipo = cuerpo.tipo;
    datos.valor = cuerpo.tipo === 'valor' ? Math.round(valor) : valor;
  }
  if (!parcial || tiene('alcance') || tiene('productos') || tiene('categoria')) {
    if (!ALCANCES.includes(cuerpo.alcance)) return { error: 'Elige a qué aplica el descuento: a unos productos, a una categoría o a todo el menú.' };
    datos.alcance = cuerpo.alcance;
    datos.productos = [];
    datos.categoria = null;
    if (cuerpo.alcance === 'productos') {
      const productos = [...new Set((Array.isArray(cuerpo.productos) ? cuerpo.productos : []).map(idDe).filter(id => /^[a-f0-9]{24}$/i.test(id)))];
      if (!productos.length) return { error: 'Elige al menos un producto para el descuento.' };
      datos.productos = productos;
    }
    if (cuerpo.alcance === 'categoria') {
      const categoria = idDe(cuerpo.categoria);
      if (!/^[a-f0-9]{24}$/i.test(categoria)) return { error: 'Elige la categoría a la que aplica el descuento.' };
      datos.categoria = categoria;
    }
  }
  if (!parcial || tiene('inicio') || tiene('fin')) {
    const inicio = cuerpo.inicio ? inicioDelDia(cuerpo.inicio) : null;
    if (cuerpo.inicio && !inicio) return { error: 'La fecha de inicio no es válida. Elígela de nuevo en el calendario.' };
    const fin = cuerpo.fin ? finDelDia(cuerpo.fin) : null;
    if (cuerpo.fin && !fin) return { error: 'La fecha de fin no es válida. Elígela de nuevo en el calendario.' };
    if (inicio && fin && fin < inicio) return { error: 'La fecha de fin no puede ser antes de la fecha de inicio.' };
    datos.inicio = inicio;
    datos.fin = fin;
  }
  if (tiene('activo')) datos.activo = Boolean(cuerpo.activo);
  return { datos };
}
