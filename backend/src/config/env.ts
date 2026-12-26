import 'dotenv/config';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isVercel = Boolean(process.env.VERCEL);

export interface CloudRedisConfig {
  url: string;
  token: string;
  key: string;
}

/**
 * Auto-detects Upstash Redis / Vercel Marketplace Redis REST credentials regardless of
 * whether Vercel injected `UPSTASH_REDIS_REST_*`, `KV_REST_API_*`, or a custom prefix.
 */
export function getCloudRedisConfig(): CloudRedisConfig | null {
  const key = (process.env.CLOUD_DB_KEY || 'haiha:limousine:db:v1').trim();

  const directPairs: Array<[string | undefined, string | undefined]> = [
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
  ];

  for (const [url, token] of directPairs) {
    if (url?.trim() && token?.trim()) {
      return { url: url.trim().replace(/\/+$/, ''), token: token.trim(), key };
    }
  }

  // Fallback scan for any Vercel Marketplace custom-prefixed Redis REST env vars
  for (const [envName, envValue] of Object.entries(process.env)) {
    if (!envValue?.trim()) continue;
    if (envName.endsWith('_REDIS_REST_URL')) {
      const tokenVar = envName.replace(/_REDIS_REST_URL$/, '_REDIS_REST_TOKEN');
      const tokenVal = process.env[tokenVar]?.trim();
      if (tokenVal) {
        return { url: envValue.trim().replace(/\/+$/, ''), token: tokenVal, key };
      }
    }
    if (envName.endsWith('_REST_API_URL')) {
      const tokenVar = envName.replace(/_REST_API_URL$/, '_REST_API_TOKEN');
      const tokenVal = process.env[tokenVar]?.trim();
      if (tokenVal) {
        return { url: envValue.trim().replace(/\/+$/, ''), token: tokenVal, key };
      }
    }
  }

  return null;
}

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
