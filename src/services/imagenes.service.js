import cloudinary, { cloudinaryConfigurado } from '../config/cloudinary.js';
import sharp from 'sharp';

const maxAnchoImagen = 1600;
const maxAltoImagen = 1600;
const calidadWebp = 78;

async function comprimirImagen(buffer) {
  try {
    let comprimida = await sharp(buffer, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: maxAnchoImagen, height: maxAltoImagen, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: calidadWebp, alphaQuality: 80, effort: 5 })
      .toBuffer();

    // Reduce a little more only when the optimized WebP is still unusually large.
    for (let calidad = calidadWebp - 8; comprimida.length > 400 * 1024 && calidad >= 54; calidad -= 8) {
      comprimida = await sharp(buffer, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: maxAnchoImagen, height: maxAltoImagen, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: calidad, alphaQuality: 75, effort: 6 })
        .toBuffer();
    }

    return comprimida;
  } catch {
    const error = new Error('No pudimos abrir esa foto. Puede estar dañada; prueba con otra imagen.');
    error.status = 400;
    throw error;
  }
}

export async function guardarImagen(archivo, carpeta) {
  if (!cloudinaryConfigurado) {
    const error = new Error('No se pudo guardar la foto porque el servicio de imágenes no está configurado. Avísale a quien administra la página.');
    error.status = 503;
    throw error;
  }

  const imagenOptimizada = await comprimirImagen(archivo.buffer);

  return new Promise((resolve, reject) => {
    const flujo = cloudinary.uploader.upload_stream(
      { folder: `el-cafe-de-lita/${carpeta}`, resource_type: 'image', format: 'webp' },
      (error, resultado) => error ? reject(error) : resolve(resultado)
    );
    flujo.end(imagenOptimizada);
  });
}

export async function eliminarImagen(publicId) {
  if (publicId && cloudinaryConfigurado) {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  }
}
