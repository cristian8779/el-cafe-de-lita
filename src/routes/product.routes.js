import { Router } from 'express';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { requireAdmin } from '../middleware/auth.js';
import { subirImagen } from '../middleware/upload.js';
import { guardarImagen, eliminarImagen } from '../services/imagenes.service.js';
import { normalizarGruposOpciones } from '../services/opciones.service.js';
import Discount from '../models/Discount.js';
import { mejorDescuento, resumenPublico } from '../services/descuentos.service.js';

const router = Router();
router.get('/', (req, res, next) => req.query.admin === 'true' ? requireAdmin(req, res, next) : next(), async (req, res, next) => {
  try {
    const esAdmin = req.query.admin === 'true';
    const filtros = esAdmin ? {} : { activo: true };
    if (!esAdmin) {
      const categoriasActivas = await Category.find({ activa: true }).distinct('_id');
      filtros.categoria = { $in: categoriasActivas };
      if (req.query.categoria && !categoriasActivas.some(id => id.toString() === req.query.categoria)) return res.json([]);
    }
    if (req.query.categoria) filtros.categoria = req.query.categoria;
    if (req.query.disponible === 'true') filtros.disponible = true;
    if (req.query.disponible === 'false') filtros.disponible = false;
    // En la tienda pública no se envían datos internos (id de la imagen en Cloudinary, versión interna).
    const [productos, descuentos] = await Promise.all([
      Product.find(filtros).select(esAdmin ? '' : '-imagenCloudinaryId -__v').populate('categoria', 'nombre slug').sort({ nombre: 1 }).lean(),
      Discount.find({ activo: true }).lean()
    ]);
    // Cada producto lleva su descuento vigente (si tiene) para mostrar el precio rebajado.
    const ahora = new Date();
    res.json(productos.map(producto => ({ ...producto, descuento: resumenPublico(mejorDescuento(producto, descuentos, ahora)) })));
  } catch (error) { next(error); }
});
router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const { descuento: _descuento, ...cuerpo } = req.body;
    const datos = { ...cuerpo, opciones: normalizarGruposOpciones(cuerpo.opciones) ?? [] };
    res.status(201).json(await Product.create(datos));
  } catch (error) { next(error); }
});
router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    const { descuento: _descuento, ...cambios } = req.body;
    if (cambios.opciones !== undefined) cambios.opciones = normalizarGruposOpciones(cambios.opciones);
    const producto = await Product.findByIdAndUpdate(req.params.id, cambios, { new: true, runValidators: true }).populate('categoria', 'nombre slug');
    if (!producto) return res.status(404).json({ mensaje: 'No encontramos ese producto. Puede que ya se haya eliminado; recarga la página.' });
    res.json(producto);
  } catch (error) { next(error); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const producto = await Product.findByIdAndDelete(req.params.id);
    if (!producto) return res.status(404).json({ mensaje: 'No encontramos ese producto. Puede que ya se haya eliminado; recarga la página.' });
    if (producto.imagenCloudinaryId) {
      try { await eliminarImagen(producto.imagenCloudinaryId); }
      catch (error) { console.error('No se pudo borrar la imagen del producto en Cloudinary:', error.message); }
    }
    res.json({ mensaje: `“${producto.nombre}” se eliminó del catálogo y ya no aparece en la tienda.` });
  } catch (error) { next(error); }
});

router.post('/:id/imagen', requireAdmin, subirImagen.single('imagen'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ mensaje: 'No recibimos ninguna foto. Elige una imagen e inténtalo de nuevo.' });
    const producto = await Product.findById(req.params.id);
    if (!producto) return res.status(404).json({ mensaje: 'No encontramos ese producto. Puede que ya se haya eliminado; recarga la página.' });
    const imagenSubida = await guardarImagen(req.file, 'productos');
    const imagenAnterior = producto.imagenCloudinaryId;
    producto.imagenUrl = imagenSubida.secure_url;
    producto.imagenCloudinaryId = imagenSubida.public_id;
    await producto.save();
    if (imagenAnterior) {
      try { await eliminarImagen(imagenAnterior); } catch (error) { console.error('No se pudo borrar la imagen anterior de Cloudinary:', error.message); }
    }
    res.json(producto);
  } catch (error) { next(error); }
});

export default router;
