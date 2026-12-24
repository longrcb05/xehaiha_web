/**
 * Browser-side End-to-End Transport Encryption for Admin APIs:
 * Ephemeral ECDH P-256 key exchange + HKDF-SHA256 -> non-extractable AES-256-GCM CryptoKey.
 *
 * Ensures ALL sensitive Admin requests & responses (security codes, passwords,
 * customer phone numbers, revenues, settings) appear ONLY as encrypted Base64
 * ciphertext (`{ enc: 1, iv, ct }`) in browser DevTools (F12 -> Network).
 */

export interface EncryptedEnvelope {
  enc: 1;
  iv: string;
  ct: string;
}

interface ActiveAdminChannel {
  channelId: string;
  aesKey: CryptoKey;
  expiresAt: number;
}

const HKDF_SALT = new TextEncoder().encode('haiha-limousine-security-salt-2026');
const HKDF_INFO = new TextEncoder().encode('haiha-admin-e2e-aes256gcm-v1');

let activeChannel: ActiveAdminChannel | null = null;
let handshakePromise: Promise<ActiveAdminChannel | null> | null = null;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isWebCryptoAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return obj.enc === 1 && typeof obj.iv === 'string' && typeof obj.ct === 'string';
}

export function getActiveChannelId(): string | null {
  if (!activeChannel || activeChannel.expiresAt <= Date.now()) return null;
  return activeChannel.channelId;
}

export function resetAdminCryptoChannel(): void {
  activeChannel = null;
  handshakePromise = null;
}

export async function ensureAdminCryptoChannel(
  apiBase: string,
  forceRotate = false,
): Promise<ActiveAdminChannel | null> {
  if (!isWebCryptoAvailable()) return null;

  if (!forceRotate && activeChannel && activeChannel.expiresAt > Date.now() + 30_000) {
    return activeChannel;
  }

  if (forceRotate) {
    activeChannel = null;
  }

  if (handshakePromise) return handshakePromise;

  handshakePromise = (async () => {
    try {
      const subtle = window.crypto.subtle;
      const clientKeyPair = await subtle.generateKey(
        { name: 'ECDH', namedCurve: 'P-256' },
        false,
        ['deriveBits'],
      );

      const clientPubSpki = await subtle.exportKey('spki', clientKeyPair.publicKey);
      const clientPublicKey = bytesToBase64(new Uint8Array(clientPubSpki));

      const res = await fetch(`${apiBase}/api/admin/crypto/handshake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientPublicKey }),
      });

      if (!res.ok) return null;
      const json = (await res.json()) as {
        data?: { channelId: string; serverPublicKey: string; expiresInSeconds: number };
      };
      if (!json.data?.channelId || !json.data?.serverPublicKey) return null;

      const serverPubKey = await subtle.importKey(
        'spki',
        base64ToBytes(json.data.serverPublicKey),
        { name: 'ECDH', namedCurve: 'P-256' },
        false,
        [],
      );

      const sharedBits = await subtle.deriveBits(
        { name: 'ECDH', public: serverPubKey },
        clientKeyPair.privateKey,
        256,
      );

      const hkdfKey = await subtle.importKey('raw', sharedBits, { name: 'HKDF' }, false, [
        'deriveKey',
      ]);

      const aesKey = await subtle.deriveKey(
        {
          name: 'HKDF',
          hash: 'SHA-256',
          salt: HKDF_SALT,
          info: HKDF_INFO,
        },
        hkdfKey,
        { name: 'AES-GCM', length: 256 },
        false, // Non-extractable from memory even via console inspection
        ['encrypt', 'decrypt'],
      );

      activeChannel = {
        channelId: json.data.channelId,
        aesKey,
        expiresAt: Date.now() + Math.max(60, json.data.expiresInSeconds - 30) * 1000,
      };
      return activeChannel;
    } catch {
      activeChannel = null;
      return null;
    } finally {
      handshakePromise = null;
    }
  })();

  return handshakePromise;
}

export async function encryptAdminBody(
  aesKey: CryptoKey,
  payload: unknown,
): Promise<EncryptedEnvelope> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded,
  );
  return {
    enc: 1,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptAdminPayload<T>(
  aesKey: CryptoKey,
  envelope: EncryptedEnvelope,
): Promise<T> {
  const iv = base64ToBytes(envelope.iv);
  const ct = base64ToBytes(envelope.ct);
  const plainBuffer = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ct,
  );
  const decoded = new TextDecoder().decode(plainBuffer);
  return JSON.parse(decoded) as T;
}

/**
 * Generates a cryptographically strong random Layer-1 security code in browser CSPRNG.
 */
export function generateStrongSecurityCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const symbols = '#@!$%&*';
  const bytes = new Uint8Array(12);
  window.crypto.getRandomValues(bytes);
  const part1 = Array.from(bytes.slice(0, 4), (b) => chars[b % chars.length]).join('');
  const part2 = Array.from(bytes.slice(4, 8), (b) => chars[b % chars.length]).join('');
  const sym = symbols[bytes[8] % symbols.length];
  const digits = String((bytes[9] * 256 + bytes[10]) % 900 + 100);
  return `HH-${part1}-${part2}${sym}${digits}`;
}
