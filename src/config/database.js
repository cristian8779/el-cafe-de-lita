import mongoose from 'mongoose';

export async function connectDatabase() {
  const uriMongo = process.env.URI_MONGODB || process.env.MONGODB_URI;
  if (!uriMongo) throw new Error('Falta configurar URI_MONGODB en .env');
  await mongoose.connect(uriMongo);
  console.log('Conectado a MongoDB Atlas');
}
