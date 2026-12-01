import mongoose from 'mongoose';

/* Descuento creado desde el panel. Se activa y se apaga solo según sus fechas. */
const discountSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true, maxlength: 60 },
  tipo: { type: String, enum: ['porcentaje', 'valor'], required: true },
  valor: { type: Number, required: true, min: 0 },
  alcance: { type: String, enum: ['productos', 'categoria', 'todo'], required: true },
  productos: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }], default: [] },
  categoria: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  inicio: { type: Date, default: null }, // sin fecha = desde ya
  fin: { type: Date, default: null },    // sin fecha = hasta que se pause
  activo: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('Discount', discountSchema);
