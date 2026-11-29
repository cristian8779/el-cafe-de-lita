import { Router } from 'express';
import CafeSettings from '../models/CafeSettings.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
const valoresIniciales = () => ({
  _id: 'general',
  tarifaDomicilioCop: Number(process.env.TARIFA_DOMICILIO_COP || process.env.DELIVERY_FEE_COP || 3000)
});

async function obtenerConfiguracion() {
  let configuracion = await CafeSettings.findById('general');
  if (!configuracion) {
    try { configuracion = await CafeSettings.create(valoresIniciales()); }
    catch (error) {
      if (error.code !== 11000) throw error;
      configuracion = await CafeSettings.findById('general');
    }
  }
  return configuracion;
}

router.get('/public', async (_req, res, next) => {
  try {
    const configuracion = await obtenerConfiguracion();
    res.json({
      tarifaDomicilioCop: configuracion.tarifaDomicilioCop,
      domicilioDisponible: configuracion.domicilioDisponible,
      recogidaDisponible: configuracion.recogidaDisponible,
      telefonoContacto: configuracion.telefonoContacto,
      direccionTienda: configuracion.direccionTienda,
      horarios: configuracion.horarios
    });
  } catch (error) { next(error); }
});

router.get('/', requireAdmin, async (_req, res, next) => {
  try { res.json(await obtenerConfiguracion()); } catch (error) { next(error); }
});

router.patch('/', requireAdmin, async (req, res, next) => {
  try {
    const camposPermitidos = ['tarifaDomicilioCop', 'domicilioDisponible', 'recogidaDisponible', 'telefonoContacto', 'direccionTienda', 'horarios'];
    const cambios = Object.fromEntries(camposPermitidos.filter(campo => req.body[campo] !== undefined).map(campo => [campo, req.body[campo]]));
    const actual = await obtenerConfiguracion();
    const propuesta = { ...actual.toObject(), ...cambios };
    if (!propuesta.domicilioDisponible && !propuesta.recogidaDisponible) {
      return res.status(400).json({ mensaje: 'Mantén disponible al menos una opción de entrega para poder recibir pedidos.' });
    }
    const configuracion = await CafeSettings.findOneAndUpdate(
      { _id: 'general' },
      { $set: cambios, $setOnInsert: valoresIniciales() },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json({ mensaje: 'Los ajustes se guardaron correctamente.', configuracion });
  } catch (error) { next(error); }
});

export default router;
