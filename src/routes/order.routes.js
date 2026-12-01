import { Router } from 'express';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import CafeSettings from '../models/CafeSettings.js';
import { requireAdmin } from '../middleware/auth.js';
import { resolverSeleccion } from '../services/opciones.service.js';
import { limpiarDireccion } from '../services/direccion.service.js';
import Discount from '../models/Discount.js';
import { mejorDescuento, precioConDescuento } from '../services/descuentos.service.js';

const router = Router();
const metodoPagoPorEntrega = { domicilio: 'pago_al_recibir', recogida: 'pago_al_recoger' };

router.post('/', async (req, res, next) => {
  try {
    const { cliente, productos, tipoEntrega, direccion, observaciones } = req.body;
    if (!cliente?.nombre?.trim() || !cliente?.telefono?.trim()) return res.status(400).json({ mensaje: 'Escribe tu nombre y un teléfono de contacto para confirmar el pedido.' });
    if (!['domicilio', 'recogida'].includes(tipoEntrega)) return res.status(400).json({ mensaje: 'Elige si quieres tu pedido a domicilio o si lo recoges en la tienda.' });
    const direccionLimpia = tipoEntrega === 'domicilio' ? limpiarDireccion(direccion) : undefined;
    const configuracion = await CafeSettings.findById('general');
    if (tipoEntrega === 'domicilio' && configuracion && !configuracion.domicilioDisponible) return res.status(400).json({ mensaje: 'En este momento no estamos haciendo domicilios. Puedes elegir recoger tu pedido en la tienda.' });
    if (tipoEntrega === 'recogida' && configuracion && !configuracion.recogidaDisponible) return res.status(400).json({ mensaje: 'En este momento no tenemos recogida en tienda. Puedes elegir domicilio.' });
    if (!Array.isArray(productos) || productos.length === 0) return res.status(400).json({ mensaje: 'Tu carrito está vacío. Agrega al menos un producto para hacer el pedido.' });
    if (productos.length > 40) return res.status(400).json({ mensaje: 'Tu pedido tiene demasiados productos distintos. Divídelo en dos pedidos, por favor.' });
    if (productos.some((elemento) => !mongoose.isValidObjectId(elemento.productoId) || !Number.isInteger(elemento.cantidad) || elemento.cantidad < 1 || elemento.cantidad > 50)) {
      return res.status(400).json({ mensaje: 'Revisa las cantidades del carrito: cada producto puede pedirse entre 1 y 50 unidades.' });
    }

    const idsProductos = [...new Set(productos.map((elemento) => String(elemento.productoId)))];
    const productosBD = await Product.find({ _id: { $in: idsProductos }, activo: true, disponible: true });
    if (productosBD.length !== idsProductos.length) {
      // Decimos exactamente cuáles productos se agotaron para que el cliente sepa qué cambiar.
      const disponibles = new Set(productosBD.map((producto) => producto.id));
      const noDisponibles = idsProductos.filter((id) => !disponibles.has(id));
      const nombres = (await Product.find({ _id: { $in: noDisponibles } }).select('nombre')).map((producto) => producto.nombre);
      const lista = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0];
      const mensaje = nombres.length
        ? `Lo sentimos, ${lista} ya no ${nombres.length === 1 ? 'está disponible' : 'están disponibles'} en este momento. ${nombres.length === 1 ? 'Lo quitamos' : 'Los quitamos'} de tu carrito; revisa y confirma de nuevo.`
        : 'Algunos productos de tu carrito ya no están en el menú. Los quitamos; revisa tu carrito y confirma de nuevo.';
      return res.status(409).json({ mensaje, productosNoDisponibles: noDisponibles });
    }
    const productosPorId = new Map(productosBD.map((producto) => [producto.id, producto]));
    const descuentos = await Discount.find({ activo: true }).lean();
    const ahora = new Date();
    // El precio de cada línea se calcula con los datos guardados: precio base + extras de las opciones elegidas,
    // y luego el descuento vigente (si hay). Nunca se usa un precio enviado por el navegador.
    const detalleProductos = productos.map(({ productoId, cantidad, opciones }) => {
      const producto = productosPorId.get(String(productoId));
      const { opciones: opcionesElegidas, extraCop } = resolverSeleccion(producto, opciones);
      const precioOriginalCop = producto.precioCop + extraCop;
      const descuento = mejorDescuento(producto, descuentos, ahora);
      const precioUnitarioCop = precioConDescuento(precioOriginalCop, descuento);
      return {
        producto: producto._id, nombre: producto.nombre, precioUnitarioCop, precioOriginalCop, cantidad, opciones: opcionesElegidas,
        descuento: descuento && precioUnitarioCop < precioOriginalCop ? { nombre: descuento.nombre, tipo: descuento.tipo, valor: descuento.valor } : undefined,
        totalLineaCop: precioUnitarioCop * cantidad
      };
    });
    const subtotalCop = detalleProductos.reduce((suma, elemento) => suma + elemento.totalLineaCop, 0);
    const ahorroCop = detalleProductos.reduce((suma, elemento) => suma + (elemento.precioOriginalCop - elemento.precioUnitarioCop) * elemento.cantidad, 0);
    const tarifaBaseCop = configuracion?.tarifaDomicilioCop ?? Number(process.env.TARIFA_DOMICILIO_COP || process.env.DELIVERY_FEE_COP || 3000);
    const tarifaAplicadaCop = tipoEntrega === 'domicilio' ? tarifaBaseCop : 0;
    const pedido = await Order.create({
      cliente: { nombre: cliente.nombre.trim(), telefono: cliente.telefono.trim() }, productos: detalleProductos,
      tipoEntrega, direccion: direccionLimpia,
      observaciones: String(observaciones || '').trim(), subtotalCop, ahorroCop, tarifaDomicilioCop: tarifaAplicadaCop, totalCop: subtotalCop + tarifaAplicadaCop,
      metodoPago: metodoPagoPorEntrega[tipoEntrega]
    });
    const mensajeAhorro = ahorroCop > 0 ? ` Con los descuentos de hoy ahorraste $${ahorroCop.toLocaleString('es-CO')}.` : '';
    res.status(201).json({ mensaje: `¡Pedido recibido! Ya lo estamos revisando. El pago se hace al recibirlo o recogerlo.${mensajeAhorro}`, pedido });
  } catch (error) { next(error); }
});

router.get('/track/:code', async (req, res, next) => {
  try {
    const code = String(req.params.code || '').replace(/^#/, '').trim().toLowerCase();
    if (!/^[a-f0-9]{6}$/.test(code)) return res.status(400).json({ mensaje: 'El código del pedido tiene 6 caracteres (letras de la A a la F y números). Revísalo e inténtalo de nuevo.' });
    const matches = await Order.aggregate([
      { $match: { $expr: { $eq: [{ $substrBytes: [{ $toString: '$_id' }, 18, 6] }, code] } } },
      { $sort: { createdAt: -1 } },
      { $limit: 2 },
      { $project: { _id: 1, estado: 1, tipoEntrega: 1, createdAt: 1, updatedAt: 1 } }
    ]);
    if (matches.length === 0) return res.status(404).json({ mensaje: 'No encontramos un pedido con ese código. Revisa que esté bien escrito o escríbenos por WhatsApp.' });
    if (matches.length > 1) return res.status(409).json({ mensaje: 'Ese código coincide con más de un pedido. Escríbenos por WhatsApp y te contamos cómo va el tuyo.' });
    const pedido = matches[0];
    res.json({ codigo: pedido._id.toString().slice(-6).toUpperCase(), estado: pedido.estado, tipoEntrega: pedido.tipoEntrega, createdAt: pedido.createdAt, updatedAt: pedido.updatedAt });
  } catch (error) { next(error); }
});

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const filtros = {};
    if (req.query.estado) filtros.estado = req.query.estado;
    res.json(await Order.find(filtros).sort({ createdAt: -1 }));
  } catch (error) { next(error); }
});

router.patch('/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const estadosPermitidos = ['recibido', 'en_preparacion', 'listo', 'en_camino', 'entregado', 'cancelado'];
    if (!estadosPermitidos.includes(req.body.estado)) return res.status(400).json({ mensaje: 'Ese estado de pedido no existe. Recarga la página e inténtalo de nuevo.' });
    const pedido = await Order.findByIdAndUpdate(req.params.id, { estado: req.body.estado }, { new: true, runValidators: true });
    if (!pedido) return res.status(404).json({ mensaje: 'No encontramos ese pedido. Puede que se haya eliminado; actualiza la lista de pedidos.' });
    res.json(pedido);
  } catch (error) { next(error); }
});

router.patch('/:id/payment', requireAdmin, async (req, res, next) => {
  try {
    if (!['pendiente', 'pagado'].includes(req.body.estadoPago)) return res.status(400).json({ mensaje: 'No reconocimos el estado de pago. Recarga la página e inténtalo de nuevo.' });
    const pedido = await Order.findByIdAndUpdate(req.params.id, { estadoPago: req.body.estadoPago }, { new: true, runValidators: true });
    if (!pedido) return res.status(404).json({ mensaje: 'No encontramos ese pedido. Puede que se haya eliminado; actualiza la lista de pedidos.' });
    res.json(pedido);
  } catch (error) { next(error); }
});

export default router;
