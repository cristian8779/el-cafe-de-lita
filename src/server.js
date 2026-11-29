import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/database.js';

const puerto = Number(process.env.PUERTO || process.env.PORT || 3000);

try {
  await connectDatabase();
  app.listen(puerto, () => console.log(`API escuchando en http://localhost:${puerto}`));
} catch (error) {
  console.error('No fue posible iniciar la API:', error.message);
  process.exit(1);
}
