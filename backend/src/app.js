import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { fileURLToPath } from 'url';
import path from 'path';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/users.routes.js';
import postRoutes from './routes/posts.routes.js';
import notificationRoutes from './routes/notifications.routes.js';
import messageRoutes from './routes/messages.routes.js';

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((origin) => origin.trim());

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'media-nest-api' }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages', messageRoutes);

app.use((_req, res) => res.status(404).json({ message: 'Route not found.' }));

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error?.name === 'MulterError') {
    return res.status(400).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'Image must be 8 MB or smaller.' : error.message });
  }
  if (error?.code === 11000) return res.status(409).json({ message: 'That email or username is already in use.' });
  if (error?.name === 'ValidationError') return res.status(400).json({ message: error.message });
  if (error?.name === 'CastError') return res.status(400).json({ message: 'Invalid resource id.' });
  if (error?.message?.includes('Only JPG')) return res.status(400).json({ message: error.message });
  if (error?.message?.includes('Cloudinary')) return res.status(503).json({ message: error.message });
  res.status(error.status || 500).json({ message: error.message || 'Something went wrong.' });
});

export default app;
