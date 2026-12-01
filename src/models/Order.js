import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
  producto: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  nombre: { type: String, required: true },
  precioUnitarioCop: { type: Number, required: true, min: 0 },
  precioOriginalCop: { type: Number, min: 0 }, // precio antes del descuento
  descuento: { type: { nombre: String, tipo: { type: String, enum: ['porcentaje', 'valor'] }, valor: Number, _id: false }, default: undefined },
  cantidad: { type: Number, required: true, min: 1 },
  opciones: {
    type: [{ grupo: { type: String, required: true }, valor: { type: String, required: true }, precioExtraCop: { type: Number, min: 0, default: 0 }, _id: false }],
    default: []
  },
  totalLineaCop: { type: Number, required: true, min: 0 }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  cliente: {
    nombre: { type: String, required: true, trim: true },
    telefono: { type: String, required: true, trim: true }
  },
  productos: { type: [orderItemSchema], required: true, validate: (productos) => productos.length > 0 },
  tipoEntrega: { type: String, enum: ['domicilio', 'recogida'], required: true },
  direccion: {
    // Pueblo sin nomenclatura: barrio + cómo llegar + ubicación GPS opcional.
    barrio: { type: String, trim: true, default: '' },
    referencia: { type: String, trim: true, default: '' },
    ubicacion: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
      precisionM: { type: Number, min: 0 }
    },
    // Campos de la versión anterior (se conservan para pedidos antiguos).
    detalle: { type: String, trim: true, default: '' },
    indicaciones: { type: String, trim: true, default: '' }
  },
  observaciones: { type: String, trim: true, default: '' },
  subtotalCop: { type: Number, required: true, min: 0 },
  ahorroCop: { type: Number, min: 0, default: 0 }, // lo que el cliente se ahorró con descuentos
  tarifaDomicilioCop: { type: Number, required: true, min: 0 },
  totalCop: { type: Number, required: true, min: 0 },
  metodoPago: { type: String, enum: ['pago_al_recibir', 'pago_al_recoger'], required: true },
  estadoPago: { type: String, enum: ['pendiente', 'pagado'], default: 'pendiente' },
  estado: { type: String, enum: ['recibido', 'en_preparacion', 'listo', 'en_camino', 'entregado', 'cancelado'], default: 'recibido' }
}, { timestamps: true });

export default mongoose.model('Order', orderSchema);
