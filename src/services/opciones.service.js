/**
 * Opciones por producto (sabores, bebida incluida, tipo de leche, adiciones…).
 *
 * Un producto puede tener grupos de opciones:
 *   { _id, nombre: 'Sabor', tipo: 'unica' | 'multiple', obligatorio: true, valores: [{ _id, nombre: 'Chai', precioExtraCop: 0 }] }
 *
 * El navegador solo envía qué eligió (ids). El precio SIEMPRE se calcula aquí con los datos guardados.
 */

const MAX_GRUPOS = 8;
const MAX_VALORES = 15;

function errorDeOpciones(mensaje) {
  const error = new Error(mensaje);
  error.status = 400;
  return error;
}

/** Limpia y valida los grupos que llegan desde el panel antes de guardarlos. */
export function normalizarGruposOpciones(grupos) {
  if (grupos === undefined) return undefined;
  if (!Array.isArray(grupos)) throw errorDeOpciones('Las opciones del producto no tienen un formato válido.');
  if (grupos.length > MAX_GRUPOS) throw errorDeOpciones(`Puedes crear hasta ${MAX_GRUPOS} grupos de opciones por producto.`);
  return grupos.map((grupo, indice) => {
    const nombre = String(grupo?.nombre || '').trim();
    if (!nombre) throw errorDeOpciones(`El grupo de opciones ${indice + 1} necesita un nombre (por ejemplo, “Sabor”).`);
    const valores = (Array.isArray(grupo.valores) ? grupo.valores : [])
      .map(valor => ({ ...(valor?._id ? { _id: valor._id } : {}), nombre: String(valor?.nombre || '').trim(), precioExtraCop: Math.max(0, Math.round(Number(valor?.precioExtraCop) || 0)) }))
      .filter(valor => valor.nombre);
    if (!valores.length) throw errorDeOpciones(`Agrega al menos una opción al grupo “${nombre}”.`);
    if (valores.length > MAX_VALORES) throw errorDeOpciones(`El grupo “${nombre}” puede tener hasta ${MAX_VALORES} opciones.`);
    const nombres = new Set();
    valores.forEach(valor => {
      const clave = valor.nombre.toLowerCase();
      if (nombres.has(clave)) throw errorDeOpciones(`La opción “${valor.nombre}” está repetida en el grupo “${nombre}”.`);
      nombres.add(clave);
    });
    return {
      ...(grupo?._id ? { _id: grupo._id } : {}),
      nombre,
      tipo: grupo.tipo === 'multiple' ? 'multiple' : 'unica',
      obligatorio: grupo.tipo === 'multiple' ? false : Boolean(grupo.obligatorio),
      valores
    };
  });
}

/**
 * Valida lo que eligió el cliente para un producto y devuelve las opciones con su precio.
 * @param producto documento del producto (con .nombre y .opciones)
 * @param seleccion [{ grupoId, valorIds: [] }] enviado por el navegador
 * @returns {{ opciones: {grupo, valor, precioExtraCop}[], extraCop: number }}
 */
export function resolverSeleccion(producto, seleccion = []) {
  const grupos = Array.isArray(producto?.opciones) ? producto.opciones : [];
  if (seleccion !== undefined && !Array.isArray(seleccion)) throw errorDeOpciones(`Las opciones elegidas para ${producto.nombre} no son válidas.`);
  const elegidasPorGrupo = new Map();
  for (const elemento of seleccion || []) {
    const grupoId = String(elemento?.grupoId || '');
    const grupo = grupos.find(g => String(g._id) === grupoId);
    if (!grupo) throw errorDeOpciones(`Las opciones de ${producto.nombre} cambiaron. Vuelve a agregarlo al carrito.`);
    if (elegidasPorGrupo.has(grupoId)) throw errorDeOpciones(`Hay opciones repetidas para ${producto.nombre}.`);
    const ids = [...new Set((Array.isArray(elemento.valorIds) ? elemento.valorIds : []).map(String))];
    elegidasPorGrupo.set(grupoId, ids);
  }

  const opciones = [];
  let extraCop = 0;
  for (const grupo of grupos) {
    const ids = elegidasPorGrupo.get(String(grupo._id)) || [];
    if (grupo.tipo !== 'multiple' && ids.length > 1) throw errorDeOpciones(`En ${producto.nombre} solo puedes elegir una opción de “${grupo.nombre}”.`);
    if (grupo.obligatorio && ids.length === 0) throw errorDeOpciones(`Elige ${grupo.nombre.toLowerCase()} para ${producto.nombre}.`);
    for (const id of ids) {
      const valor = grupo.valores.find(v => String(v._id) === id);
      if (!valor) throw errorDeOpciones(`Las opciones de ${producto.nombre} cambiaron. Vuelve a agregarlo al carrito.`);
      const precioExtraCop = Math.max(0, Number(valor.precioExtraCop) || 0);
      opciones.push({ grupo: grupo.nombre, valor: valor.nombre, precioExtraCop });
      extraCop += precioExtraCop;
    }
  }
  return { opciones, extraCop };
}
