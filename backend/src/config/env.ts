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
  dataFile: isVercel
    ? path.join(os.tmpdir(), 'haiha-limousine-db.json')
    : path.resolve(__dirname, '../../data/db.json'),
};
