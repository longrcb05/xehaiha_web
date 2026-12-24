import crypto from 'node:crypto';
import { ENV } from '../config/env.js';

export interface EncryptedEnvelope {
  enc: 1;
  iv: string;
  ct: string;
}

const CHANNEL_TTL_MS = 30 * 60 * 1000; // 30 minutes per ephemeral ECDH keypair
const HKDF_INFO = Buffer.from('haiha-admin-e2e-aes256gcm-v1', 'utf8');
const HKDF_SALT = Buffer.from('haiha-limousine-security-salt-2026', 'utf8');

// Derived 32-byte server seal key for stateless channel tokens (works across Vercel Serverless instances!)
function getServerSealKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(`haiha-channel-seal:${ENV.adminTokenSecret}`)
    .digest();
}

/**
 * Hashes a secret (security code or admin password) using salted scrypt (irreversible).
 */
export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time verification against either a salted scrypt hash or a plain ENV fallback.
 */
export function verifySecret(plain: string, storedOrFallback: string): boolean {
  if (storedOrFallback.startsWith('scrypt$')) {
    const parts = storedOrFallback.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hexHash] = parts;
    try {
      const derived = crypto.scryptSync(plain, salt, 64);
      const expected = Buffer.from(hexHash, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }
  const hashA = crypto.createHash('sha256').update(plain).digest();
  const hashB = crypto.createHash('sha256').update(storedOrFallback).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Establishes an ephemeral ECDH P-256 shared AES-256-GCM channel with the Admin browser.
 * Seals the derived 256-bit key into a stateless encrypted `channelId` token bound to
 * `tokenVersion` so it works reliably across Vercel Serverless instances AND immediately
 * invalidates when sessions are revoked!
 */
export function createEcdhChannel(
  clientPublicKeySpkiBase64: string,
  tokenVersion = 1,
): {
  channelId: string;
  serverPublicKey: string;
  expiresInSeconds: number;
} {
  const clientPubKey = crypto.createPublicKey({
    key: Buffer.from(clientPublicKeySpkiBase64, 'base64'),
    format: 'der',
    type: 'spki',
  });

  const { publicKey: serverPubKey, privateKey: serverPrivKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });

  const sharedSecret = crypto.diffieHellman({
    privateKey: serverPrivKey,
    publicKey: clientPubKey,
  });

  const aesKey = Buffer.from(
    crypto.hkdfSync('sha256', sharedSecret, HKDF_SALT, HKDF_INFO, 32),
  );

  // Seal ephemeral AES key statelessly using AES-256-GCM under server seal key
  const sealIv = crypto.randomBytes(12);
  const sealCipher = crypto.createCipheriv('aes-256-gcm', getServerSealKey(), sealIv);
  const sealPayload = Buffer.from(
    JSON.stringify({
      k: aesKey.toString('base64'),
      exp: Date.now() + CHANNEL_TTL_MS,
      tv: tokenVersion,
    }),
    'utf8',
  );
  const sealedCt = Buffer.concat([sealCipher.update(sealPayload), sealCipher.final()]);
  const sealTag = sealCipher.getAuthTag();
  const channelId = `v1.${sealIv.toString('base64url')}.${Buffer.concat([sealedCt, sealTag]).toString('base64url')}`;

  const serverPublicKey = serverPubKey
    .export({ format: 'der', type: 'spki' })
    .toString('base64');

  return {
    channelId,
    serverPublicKey,
    expiresInSeconds: Math.floor(CHANNEL_TTL_MS / 1000),
  };
}

/**
 * Statelessly unseals and validates a `channelId` token on any server instance.
 */
export function getChannelKey(channelId: string, expectedTokenVersion?: number): Buffer | null {
  try {
    const parts = channelId.split('.');
    if (parts.length !== 3 || parts[0] !== 'v1') return null;
    const iv = Buffer.from(parts[1], 'base64url');
    const combined = Buffer.from(parts[2], 'base64url');
    if (iv.length !== 12 || combined.length < 17) return null;

    const ct = combined.subarray(0, combined.length - 16);
    const tag = combined.subarray(combined.length - 16);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getServerSealKey(), iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plain) as { k?: string; exp?: number; tv?: number };

    if (!parsed.k || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    if (expectedTokenVersion !== undefined && parsed.tv !== expectedTokenVersion) {
      return null;
    }
    const keyBuf = Buffer.from(parsed.k, 'base64');
    return keyBuf.length === 32 ? keyBuf : null;
  } catch {
    return null;
  }
}

export function clearAllCryptoChannels(): void {
  // Channels are stateless and automatically invalidated when db.security.tokenVersion increments.
}

export function isEncryptedEnvelope(body: unknown): body is EncryptedEnvelope {
  if (!body || typeof body !== 'object') return false;
  const obj = body as Record<string, unknown>;
  return obj.enc === 1 && typeof obj.iv === 'string' && typeof obj.ct === 'string';
}

/**
 * Encrypts a JSON-serializable payload with AES-256-GCM (Web Crypto compatible: ciphertext || 16-byte tag).
 */
export function encryptPayload(key: Buffer, payload: unknown): EncryptedEnvelope {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, authTag]);

  return {
    enc: 1,
    iv: iv.toString('base64'),
    ct: combined.toString('base64'),
  };
}

/**
 * Decrypts a Web Crypto AES-256-GCM envelope (`ct` = ciphertext || 16-byte authTag) back to JSON.
 */
export function decryptPayload(key: Buffer, envelope: EncryptedEnvelope): unknown {
  const iv = Buffer.from(envelope.iv, 'base64');
  const combined = Buffer.from(envelope.ct, 'base64');
  if (combined.length < 17) {
    throw new Error('Ciphertext quá ngắn hoặc bị hỏng.');
  }
  const ciphertext = combined.subarray(0, combined.length - 16);
  const authTag = combined.subarray(combined.length - 16);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}
