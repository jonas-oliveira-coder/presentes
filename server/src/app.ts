import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { authRouter } from './routes/auth.js';
import { giftsRouter } from './routes/gifts.js';
import { contributionsRouter } from './routes/contributions.js';
import { adminRouter } from './routes/admin.js';
import { rsvpRouter } from './routes/rsvp.js';
import { categoriesRouter } from './routes/categories.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'presentes-server' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/gifts', giftsRouter);
  app.use('/api/contributions', contributionsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/rsvp', rsvpRouter);
  app.use('/api/categories', categoriesRouter);

  if (process.env.NODE_ENV === 'production') {
    const clientDist = path.resolve(__dirname, '../../client/dist');
    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist));
      app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(path.join(clientDist, 'index.html'));
      });
    }
  }

  return app;
}
