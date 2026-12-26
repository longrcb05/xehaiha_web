import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { ENV } from './config/env.js';
import { securityHeaders } from './middleware/security.js';
import {
  flushPendingCloudWrite,
  getLastCloudError,
  getStorageMode,
  hasPendingCloudWrite,
  isCloudDbEnabled,
  readDb,
  syncDbFromCloud,
} from './store/jsonStore.js';
import { tripsRouter } from './routes/trips.routes.js';
import { bookingsRouter } from './routes/bookings.routes.js';
import { newsRouter } from './routes/news.routes.js';
import { contactsRouter } from './routes/contacts.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { paymentsRouter } from './routes/payments.routes.js';

export const app = express();

app.disable('x-powered-by');
app.use(securityHeaders);
app.use(
  cors({
    origin:
      ENV.corsOrigin === '*'
        ? true
        : ENV.corsOrigin.split(',').map((o) => o.trim()),
  }),
);
app.use(express.json({ limit: '1mb' }));

// Cloud DB Sync Middleware (Upstash Redis on Vercel Serverless):
// 1. Pulls fresh persisted state from Cloud Redis before handling any `/api/*` request.
// 2. Flushes any `writeDb()` mutations durably to Cloud Redis BEFORE sending the HTTP response.
app.use('/api', async (_req, res, next) => {
  if (!isCloudDbEnabled()) {
    next();
    return;
  }

  await syncDbFromCloud();

  const rawJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (!hasPendingCloudWrite()) {
      return rawJson(body);
    }
    void flushPendingCloudWrite()
      .catch((err) => console.error('[CloudDB] Response flush error:', err))
      .finally(() => {
        if (!res.headersSent) {
          rawJson(body);
        }
      });
    return res;
  }) as express.Response['json'];

  next();
});

// Health check
app.get('/api/health', (_req, res) => {
  const db = readDb();
  res.json({
    status: 'ok',
    service: 'hai-ha-limousine-backend',
    version: '2.0.0',
    runtime: ENV.isVercel ? 'vercel-serverless' : 'node',
    storageMode: getStorageMode(),
    cloudDbConnected: isCloudDbEnabled(),
    cloudDbError: getLastCloudError(),
    onlineBookingEnabled: db.settings?.onlineBookingEnabled ?? true,
    totalTrips: db.trips.length,
    timestamp: new Date().toISOString(),
  });
});

// Domain routes
app.use('/api', tripsRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/news', newsRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/admin', adminRouter);

// 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint không tồn tại.' });
});

// Unified standalone SPA serving when running locally (Vercel serves frontend/dist via CDN)
if (!ENV.isVercel) {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const frontendDist = path.resolve(__dirname, '../../frontend/dist');
  const indexHtml = path.join(frontendDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(frontendDist));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtml);
    });
  }
}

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
