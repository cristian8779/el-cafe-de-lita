import multer from 'multer';

const tiposImagenPermitidos = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export const subirImagen = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, archivo, callback) => {
    if (!tiposImagenPermitidos.has(archivo.mimetype)) {
      const error = new Error('Esa imagen no es compatible. Usa una foto en formato JPG, PNG, WEBP o AVIF.');
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  }
});
