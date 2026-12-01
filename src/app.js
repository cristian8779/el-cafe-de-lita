import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/auth.routes.js';
import rutasCategorias from './routes/category.routes.js';
import rutasProductos from './routes/product.routes.js';
import orderRoutes from './routes/order.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import discountRoutes from './routes/discount.routes.js';
import { notFound, errorHandler } from './middleware/errors.js';

const aplicacion = express();
aplicacion.use(helmet());
aplicacion.use(cors({ origin: (process.env.ORIGEN_CLIENTE || process.env.CLIENT_ORIGIN)?.split(',') || 'http://localhost:5173' }));
aplicacion.use(express.json({ limit: '1mb' }));

aplicacion.get('/api/health', (_req, res) => res.json({ estado: 'ok', servicio: 'api-el-cafe-de-lita' }));
aplicacion.use('/api/auth', authRoutes);
aplicacion.use('/api/categories', rutasCategorias);
aplicacion.use('/api/products', rutasProductos);
aplicacion.use('/api/orders', orderRoutes);
aplicacion.use('/api/settings', settingsRoutes);
aplicacion.use('/api/discounts', discountRoutes);
aplicacion.use(notFound);
aplicacion.use(errorHandler);

export default aplicacion;
