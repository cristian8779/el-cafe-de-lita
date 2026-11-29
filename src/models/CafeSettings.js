import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema({
  _id: { type: String, default: 'general' },
  tarifaDomicilioCop: { type: Number, required: true, min: 0, default: Number(process.env.TARIFA_DOMICILIO_COP || process.env.DELIVERY_FEE_COP || 3000) },
  domicilioDisponible: { type: Boolean, default: true },
  recogidaDisponible: { type: Boolean, default: true },
  telefonoContacto: { type: String, trim: true, default: '' },
  direccionTienda: { type: String, trim: true, default: '' },
  horarios: { type: String, trim: true, default: '' }
}, { timestamps: true, versionKey: false });

export default mongoose.model('CafeSettings', settingsSchema);
