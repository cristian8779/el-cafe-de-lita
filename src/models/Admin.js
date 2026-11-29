import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  correo: { type: String, required: true, unique: true, lowercase: true, trim: true },
  hashContrasena: { type: String, required: true, select: false },
  rol: { type: String, enum: ['administrador'], default: 'administrador' }
}, { timestamps: true });

adminSchema.index({ rol: 1 }, { unique: true });

export default mongoose.model('Admin', adminSchema);
