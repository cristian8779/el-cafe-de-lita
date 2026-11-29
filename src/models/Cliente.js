import mongoose from 'mongoose';

const clienteSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  correo: { type: String, required: true, unique: true, lowercase: true, trim: true },
  hashContrasena: { type: String, required: true, select: false },
  rol: { type: String, enum: ['cliente'], default: 'cliente', immutable: true }
}, { timestamps: true });

export default mongoose.model('Cliente', clienteSchema);
