import { Router } from 'express';
import mongoose from 'mongoose';
import Discount from '../models/Discount.js';
import { requireAdmin } from '../middleware/auth.js';
import { limpiarDescuento } from '../services/descuentos.service.js';

/* Descuentos: solo la administración puede verlos y cambiarlos. */
const router = Router();
router.use(requireAdmin);

const conNombres = consulta => consulta.populate('productos', 'nombre precioCop imagenUrl').populate('categoria', 'nombre');
const idValido = (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) return true;
  res.status(404).json({ mensaje: 'No encontramos ese descuento. Puede que ya se haya eliminado; recarga la página.' });
  return false;
};

router.get('/', async (_req, res, next) => {
  try { res.json(await conNombres(Discount.find().sort({ createdAt: -1 }))); } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const { datos, error } = limpiarDescuento(req.body);
    if (error) return res.status(400).json({ mensaje: error });
    const descuento = await Discount.create(datos);
    res.status(201).json(await conNombres(Discount.findById(descuento._id)));
  } catch (error) { next(error); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!idValido(req, res)) return;
    const { datos, error } = limpiarDescuento(req.body, { parcial: true });
    if (error) return res.status(400).json({ mensaje: error });
    const descuento = await conNombres(Discount.findByIdAndUpdate(req.params.id, datos, { new: true, runValidators: true }));
    if (!descuento) return res.status(404).json({ mensaje: 'No encontramos ese descuento. Puede que ya se haya eliminado; recarga la página.' });
    res.json(descuento);
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!idValido(req, res)) return;
    const descuento = await Discount.findByIdAndDelete(req.params.id);
    if (!descuento) return res.status(404).json({ mensaje: 'No encontramos ese descuento. Puede que ya se haya eliminado; recarga la página.' });
    res.json({ mensaje: `El descuento “${descuento.nombre}” se eliminó y los precios volvieron a la normalidad.` });
  } catch (error) { next(error); }
});

export default router;
