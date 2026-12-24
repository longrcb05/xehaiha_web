import 'dotenv/config';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isVercel = Boolean(process.env.VERCEL);

export const ENV = {
  port: Number(process.env.PORT) || 4000,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  isVercel,
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'haiha2026',
  adminSecurityCode: process.env.ADMIN_SECURITY_CODE || 'HH-SEC-2026#905',
  adminTokenSecret: process.env.ADMIN_TOKEN_SECRET || 'haiha-limousine-admin-secret-2026',
  paymentWebhookKey: process.env.PAYMENT_WEBHOOK_KEY || 'haiha-vietqr-webhook-2026',
  dataFile: isVercel
    ? path.join(os.tmpdir(), 'haiha-limousine-db.json')
    : path.resolve(__dirname, '../../data/db.json'),
};
