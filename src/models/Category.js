import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  descripcion: { type: String, trim: true, default: '' },
  imagenUrl: { type: String, trim: true, default: '' },
  imagenCloudinaryId: { type: String, trim: true, default: '' },
  activa: { type: Boolean, default: true },
  orden: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model('Category', categorySchema);
