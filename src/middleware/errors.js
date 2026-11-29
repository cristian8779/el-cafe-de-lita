export function notFound(_req, res) {
  res.status(404).json({ mensaje: 'No encontramos lo que buscas. Revisa el enlace o vuelve a la página principal.' });
}

export function errorHandler(error, _req, res, _next) {
  if (error.name === 'MulterError') {
    const mensaje = error.code === 'LIMIT_FILE_SIZE' ? 'La foto pesa más de 5 MB. Elige una más liviana o redúcela e inténtalo de nuevo.' : 'No pudimos leer el archivo. Intenta subir la foto otra vez.';
    return res.status(400).json({ mensaje });
  }
  if (error.name === 'ValidationError') {
    const detalles = Object.values(error.errors).map((elemento) => {
      const ruta = String(elemento.path || '');
      const campo = { nombre: 'el nombre', correo: 'el correo electrónico', password: 'la contraseña', precioCop: 'el precio', categoria: 'la categoría', slug: 'el nombre de la categoría', descripcion: 'la descripción', orden: 'el orden', cantidad: 'la cantidad', telefono: 'el teléfono' }[ruta.split('.').pop()] || (ruta.startsWith('opciones') ? 'las opciones del producto' : 'uno de los datos');
      if (elemento.kind === 'required') return `Falta completar ${campo}.`;
      if (elemento.kind === 'min') return `Revisa ${campo}: no puede ser menor que ${elemento.properties.min}.`;
      if (elemento.kind === 'max') return `Revisa ${campo}: no puede ser mayor que ${elemento.properties.max}.`;
      if (elemento.kind === 'maxlength') return `Revisa ${campo}: es demasiado largo.`;
      return `Revisa ${campo}: el valor escrito no es válido.`;
    });
    return res.status(400).json({ mensaje: 'Hay un dato por corregir.', detalles });
  }
  if (error.name === 'CastError') return res.status(400).json({ mensaje: 'No encontramos ese elemento. Puede que ya se haya eliminado; recarga la página e inténtalo de nuevo.' });
  if (error.code === 11000) {
    const campo = Object.keys(error.keyPattern || {})[0];
    const mensaje = campo === 'correo' ? 'Este correo ya está registrado.' : campo === 'slug' ? 'Ya tienes una categoría con ese nombre. Usa un nombre distinto.' : 'Ya existe algo guardado con esos mismos datos.';
    return res.status(409).json({ mensaje });
  }
  console.error(error);
  const status = error.status || 500;
  res.status(status).json({ mensaje: status >= 500 ? 'Tuvimos un problema al procesar tu solicitud. Inténtalo de nuevo en unos minutos.' : (error.message || 'No pudimos completar la solicitud. Revisa los datos e inténtalo de nuevo.') });
}
