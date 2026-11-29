import mongoose from 'mongoose';

/* Opciones por producto: sabores, bebida incluida, tipo de leche, adiciones… */
const valorOpcionSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true, maxlength: 60 },
  precioExtraCop: { type: Number, min: 0, default: 0 }
});

const grupoOpcionesSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true, maxlength: 60 },
  tipo: { type: String, enum: ['unica', 'multiple'], default: 'unica' },
  obligatorio: { type: Boolean, default: true },
  valores: { type: [valorOpcionSchema], validate: (valores) => valores.length > 0 }
});

const productSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true, default: '' },
  precioCop: { type: Number, required: true, min: 0 },
  categoria: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  imagenUrl: { type: String, trim: true, default: '' },
  imagenCloudinaryId: { type: String, trim: true, default: '' },
  disponible: { type: Boolean, default: true },
  activo: { type: Boolean, default: true },
  opciones: { type: [grupoOpcionesSchema], default: [] }
}, { timestamps: true });

export default mongoose.model('Product', productSchema);
