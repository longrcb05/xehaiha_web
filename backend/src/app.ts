import express from 'express';
import cors from 'cors';
import { ENV } from './config/env.js';
import { tripsRouter } from './routes/trips.routes.js';
import { bookingsRouter } from './routes/bookings.routes.js';
import { newsRouter } from './routes/news.routes.js';
import { contactsRouter } from './routes/contacts.routes.js';

export const app = express();

app.use(
  cors({
    origin:
      ENV.corsOrigin === '*'
        ? true
        : ENV.corsOrigin.split(',').map((o) => o.trim()),
  }),
);
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'hai-ha-limousine-backend',
    runtime: ENV.isVercel ? 'vercel-serverless' : 'node',
    timestamp: new Date().toISOString(),
  });
});

// Domain routes
app.use('/api', tripsRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/news', newsRouter);
app.use('/api/contacts', contactsRouter);

// 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint không tồn tại.' });
});

// Global error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error('[Backend Error]', err);
    res.status(500).json({ error: 'Lỗi hệ thống máy chủ. Vui lòng thử lại sau.' });
  },
);

export default app;
