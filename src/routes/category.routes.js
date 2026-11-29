import { Router } from 'express';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { requireAdmin } from '../middleware/auth.js';
import { subirImagen } from '../middleware/upload.js';
import { guardarImagen, eliminarImagen } from '../services/imagenes.service.js';

const router = Router();
router.get('/', (req, res, next) => req.query.admin === 'true' ? requireAdmin(req, res, next) : next(), async (req, res, next) => {
  try {
    const esAdmin = req.query.admin === 'true';
    res.json(await Category.find(esAdmin ? {} : { activa: true }).select(esAdmin ? '' : '-imagenCloudinaryId -__v').sort({ orden: 1, nombre: 1 }));
  } catch (error) { next(error); }
});
router.post('/', requireAdmin, async (req, res, next) => {
  try { res.status(201).json(await Category.create(req.body)); } catch (error) { next(error); }
});
router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    const categoria = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!categoria) return res.status(404).json({ mensaje: 'No encontramos esa categoría. Puede que ya se haya eliminado; recarga la página.' });
    res.json(categoria);
  } catch (error) { next(error); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const cantidadProductos = await Product.countDocuments({ categoria: req.params.id });
    if (cantidadProductos > 0) return res.status(409).json({ mensaje: `No puedes eliminar esta categoría porque tiene ${cantidadProductos} ${cantidadProductos === 1 ? 'producto asociado' : 'productos asociados'}. Primero cambia esos productos de categoría o elimínalos.` });
    const categoria = await Category.findByIdAndDelete(req.params.id);
    if (!categoria) return res.status(404).json({ mensaje: 'No encontramos esa categoría. Puede que ya se haya eliminado; recarga la página.' });
    if (categoria.imagenCloudinaryId) {
      try { await eliminarImagen(categoria.imagenCloudinaryId); }
      catch (error) { console.error('No se pudo borrar la imagen de la categoría en Cloudinary:', error.message); }
    }
    res.json({ mensaje: `La categoría “${categoria.nombre}” se eliminó.` });
  } catch (error) { next(error); }
});

router.post('/:id/imagen', requireAdmin, subirImagen.single('imagen'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ mensaje: 'No recibimos ninguna foto. Elige una imagen e inténtalo de nuevo.' });
    const categoria = await Category.findById(req.params.id);
    if (!categoria) return res.status(404).json({ mensaje: 'No encontramos esa categoría. Puede que ya se haya eliminado; recarga la página.' });
    const imagenSubida = await guardarImagen(req.file, 'categorias');
    const imagenAnterior = categoria.imagenCloudinaryId;
    categoria.imagenUrl = imagenSubida.secure_url;
    categoria.imagenCloudinaryId = imagenSubida.public_id;
    await categoria.save();
    if (imagenAnterior) {
      try { await eliminarImagen(imagenAnterior); } catch (error) { console.error('No se pudo borrar la imagen anterior de Cloudinary:', error.message); }
    }
    res.json(categoria);
  } catch (error) { next(error); }
});

export default router;
