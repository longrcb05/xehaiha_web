import fs from 'node:fs';
import path from 'node:path';
import { ENV, getCloudRedisConfig, type CloudRedisConfig } from '../config/env.js';
import type {
  ActivityLog,
  AdminSecurityConfig,
  BookingTicket,
  DatabaseSchema,
} from '../types/index.js';
import { DEFAULT_SYSTEM_SETTINGS, INITIAL_DB } from './seedData.js';

export const DEFAULT_SECURITY_CONFIG: AdminSecurityConfig = {
  maxFailedAttempts: 5,
  lockoutMinutes: 15,
  idleTimeoutMinutes: 15,
  maskSensitiveUi: false,
  tokenVersion: 1,
  gateVersion: 1,
  updatedAt: new Date().toISOString(),
};

const MAX_ACTIVITY_LOGS = 100;

// In-memory cache to eliminate redundant Windows disk I/O & EBUSY races under concurrent load
let cachedDb: DatabaseSchema | null = null;
let cachedFilePath = '';
let cachedMtimeMs = -1;

// Upstash Cloud Redis serialized write-through queue (for Vercel Serverless persistence)
let pendingCloudWriteCount = 0;
let cloudWriteChain: Promise<void> = Promise.resolve();
let lastCloudError: string | null = null;

export function isCloudDbEnabled(): boolean {
  return getCloudRedisConfig() !== null;
}

export function hasPendingCloudWrite(): boolean {
  return pendingCloudWriteCount > 0;
}

export function getLastCloudError(): string | null {
  return lastCloudError;
}

async function upstashCommand<T = unknown>(
  cfg: CloudRedisConfig,
  command: string[],
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Upstash Redis HTTP ${res.status}: ${errText.slice(0, 160)}`);
    }
    const json = (await res.json()) as { result?: T; error?: string };
    if (json.error) {
      throw new Error(`Upstash Redis error: ${json.error}`);
    }
    return json.result as T;
  } finally {
    clearTimeout(timer);
  }
}

function scheduleCloudWrite(snapshot: DatabaseSchema): void {
  const cfg = getCloudRedisConfig();
  if (!cfg) return;

  const serialized = JSON.stringify(snapshot);
  pendingCloudWriteCount += 1;
  cloudWriteChain = cloudWriteChain
    .then(async () => {
      await upstashCommand(cfg, ['SET', cfg.key, serialized]);
      lastCloudError = null;
    })
    .catch((err) => {
      lastCloudError = err instanceof Error ? err.message : String(err);
      console.error('[CloudDB] Write failed:', lastCloudError);
    })
    .finally(() => {
      pendingCloudWriteCount = Math.max(0, pendingCloudWriteCount - 1);
    });
}

export async function flushPendingCloudWrite(): Promise<void> {
  if (pendingCloudWriteCount > 0) {
    await cloudWriteChain;
  }
}

/**
 * Pulls the latest persisted DatabaseSchema from Upstash Cloud Redis into memory
 * before handling an API request on Vercel Serverless. Always awaits any in-flight
 * local write first so a container never reads stale data over its own pending write.
 */
export async function syncDbFromCloud(): Promise<void> {
  const cfg = getCloudRedisConfig();
  if (!cfg) return;

  await flushPendingCloudWrite();

  try {
    const raw = await upstashCommand<string | null>(cfg, ['GET', cfg.key]);
    if (typeof raw === 'string' && raw.trim().length > 0) {
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      const normalized = normalizeDb(parsed);
      if (purgeExpiredHolds(normalized)) {
        cachedDb = structuredClone(normalized);
        cachedFilePath = `cloud:${cfg.key}`;
        scheduleCloudWrite(normalized);
        await flushPendingCloudWrite();
      } else {
        cachedDb = structuredClone(normalized);
        cachedFilePath = `cloud:${cfg.key}`;
      }
      lastCloudError = null;
      return;
    }

    // First boot on a brand-new Cloud Redis store: seed cleanly & persist
    const seed = buildFreshDb();
    cachedDb = structuredClone(seed);
    cachedFilePath = `cloud:${cfg.key}`;
    scheduleCloudWrite(seed);
    await flushPendingCloudWrite();
    lastCloudError = null;
  } catch (err) {
    lastCloudError = err instanceof Error ? err.message : String(err);
    console.error('[CloudDB] Sync read failed, using in-memory/local fallback:', lastCloudError);
  }
}

function atomicWriteFile(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.floor(Math.random() * 1000)}.tmp`;
  try {
    fs.writeFileSync(tmpPath, content, 'utf-8');
    // Retry rename briefly on Windows if AV/file-watcher transiently locks target
    let renamed = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        fs.renameSync(tmpPath, filePath);
        renamed = true;
        break;
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code !== 'EPERM' && code !== 'EBUSY') throw err;
      }
    }
    if (!renamed) {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup errors
      }
      fs.writeFileSync(filePath, content, 'utf-8');
    }
  } catch {
    // Fallback direct write if rename across devices fails
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup errors
    }
    fs.writeFileSync(filePath, content, 'utf-8');
  }
}

function buildFreshDb(): DatabaseSchema {
  return {
    ...structuredClone(INITIAL_DB),
    lockedCabins: {},
    settings: { ...DEFAULT_SYSTEM_SETTINGS },
    security: { ...DEFAULT_SECURITY_CONFIG },
    activityLogs: [],
  };
}

function ensureStoreFile(): void {
  const dir = path.dirname(ENV.dataFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(ENV.dataFile)) {
    atomicWriteFile(ENV.dataFile, JSON.stringify(buildFreshDb(), null, 2));
  }
}

export function isExpiredUnpaidHold(booking: BookingTicket, now = Date.now()): boolean {
  if (booking.paymentStatus === 'paid') return false;
  if (booking.status === 'pending_payment') {
    if (!booking.holdExpiresAt) return true;
    return Date.parse(booking.holdExpiresAt) <= now;
  }
  // Legacy safety: expire old unpaid holds that still had status='confirmed'
  if (booking.status === 'confirmed' && booking.paymentStatus === 'unpaid' && booking.holdExpiresAt) {
    return Date.parse(booking.holdExpiresAt) <= now;
  }
  return false;
}

/**
 * Strict revenue/manifest eligibility check:
 * Only confirmed tickets whose payment is settled (or legacy counter/seeded tickets)
 * count as real booked tickets & revenue. Temporary `pending_payment` holds NEVER count.
 */
export function isSettledConfirmedBooking(booking: BookingTicket): boolean {
  if (booking.status !== 'confirmed') return false;
  if (booking.paymentStatus === 'unpaid') return false;
  return true;
}

/**
 * Active temporary hold awaiting VietQR bank transfer.
 */
export function isActivePendingHold(booking: BookingTicket, now = Date.now()): boolean {
  if (booking.status !== 'pending_payment') return false;
  if (booking.paymentStatus === 'paid') return false;
  if (!booking.holdExpiresAt) return false;
  return Date.parse(booking.holdExpiresAt) > now;
}

/**
 * Automatically expires overdue unpaid holds and frees their cabins on server reads.
 */
export function purgeExpiredHolds(db: DatabaseSchema): boolean {
  const now = Date.now();
  let changed = false;

  for (const booking of db.bookings) {
    if (isExpiredUnpaidHold(booking, now)) {
      booking.status = 'expired';
      booking.holdExpiresAt = undefined;
      appendActivityLog(
        db,
        'booking.expired',
        `Hết hạn giữ chỗ chưa thanh toán — tự động hủy & nhả cabin ${booking.cabins.join(', ')} (${booking.ticketCode})`,
        'hệ thống',
      );
      changed = true;
    }
  }

  return changed;
}

function normalizeDb(parsed: Partial<DatabaseSchema>): DatabaseSchema {
  return {
    trips:
      Array.isArray(parsed.trips) && parsed.trips.length > 0
        ? parsed.trips
        : structuredClone(INITIAL_DB.trips),
    popularRouteGroups: INITIAL_DB.popularRouteGroups,
    news:
      Array.isArray(parsed.news) && parsed.news.length > 0
        ? parsed.news
        : structuredClone(INITIAL_DB.news),
    bookings: Array.isArray(parsed.bookings)
      ? parsed.bookings
      : structuredClone(INITIAL_DB.bookings),
    contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
    lockedCabins:
      parsed.lockedCabins && typeof parsed.lockedCabins === 'object' ? parsed.lockedCabins : {},
    settings: {
      ...DEFAULT_SYSTEM_SETTINGS,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
    },
    security: {
      ...DEFAULT_SECURITY_CONFIG,
      ...(parsed.security && typeof parsed.security === 'object' ? parsed.security : {}),
    },
    activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
  };
}

function updateCache(filePath: string, data: DatabaseSchema): void {
  cachedDb = structuredClone(data);
  cachedFilePath = filePath;
  try {
    cachedMtimeMs = fs.statSync(filePath).mtimeMs;
  } catch {
    cachedMtimeMs = Date.now();
  }
}

export function readDb(): DatabaseSchema {
  const cloudCfg = getCloudRedisConfig();
  if (cloudCfg) {
    const cloudKey = `cloud:${cloudCfg.key}`;
    if (cachedDb && cachedFilePath === cloudKey) {
      const cloned = structuredClone(cachedDb);
      if (purgeExpiredHolds(cloned)) {
        writeDb(cloned);
      }
      return cloned;
    }
    // Fallback if readDb() called outside HTTP middleware (e.g. startup sweep)
    const fresh = buildFreshDb();
    cachedDb = structuredClone(fresh);
    cachedFilePath = cloudKey;
    return fresh;
  }

  ensureStoreFile();
  const targetFile = ENV.dataFile;

  // Serve from in-memory cache if file path & mtime are unchanged
  if (cachedDb && cachedFilePath === targetFile) {
    try {
      const mtime = fs.statSync(targetFile).mtimeMs;
      if (mtime === cachedMtimeMs) {
        const cloned = structuredClone(cachedDb);
        if (purgeExpiredHolds(cloned)) {
          writeDb(cloned);
        }
        return cloned;
      }
    } catch {
      // Fall through to disk read
    }
  }

  try {
    const raw = fs.readFileSync(targetFile, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const db = normalizeDb(parsed);

    if (purgeExpiredHolds(db)) {
      atomicWriteFile(targetFile, JSON.stringify(db, null, 2));
    }

    updateCache(targetFile, db);
    return db;
  } catch (err) {
    // CRITICAL: Never wipe a valid DB on transient Windows EBUSY/EPERM read locks
    if (cachedDb && cachedFilePath === targetFile) {
      return structuredClone(cachedDb);
    }
    const isJsonCorrupt = err instanceof SyntaxError;
    if (!isJsonCorrupt) {
      throw err;
    }
    try {
      if (fs.existsSync(targetFile)) {
        fs.copyFileSync(targetFile, `${targetFile}.corrupt.${Date.now()}.bak`);
      }
    } catch {
      // ignore backup error
    }
    const fresh = buildFreshDb();
    atomicWriteFile(targetFile, JSON.stringify(fresh, null, 2));
    updateCache(targetFile, fresh);
    return fresh;
  }
}

export function writeDb(data: DatabaseSchema): void {
  const cloudCfg = getCloudRedisConfig();
  if (cloudCfg) {
    cachedDb = structuredClone(data);
    cachedFilePath = `cloud:${cloudCfg.key}`;
    scheduleCloudWrite(data);
    return;
  }

  ensureStoreFile();
  const targetFile = ENV.dataFile;
  atomicWriteFile(targetFile, JSON.stringify(data, null, 2));
  updateCache(targetFile, data);
}

export function appendActivityLog(
  db: DatabaseSchema,
  action: string,
  detail: string,
  actor = 'system',
): ActivityLog {
  const entry: ActivityLog = {
    id: `LOG${Date.now()}${Math.floor(Math.random() * 100)}`,
    action,
    detail,
    actor,
    timestamp: new Date().toISOString(),
  };
  if (!Array.isArray(db.activityLogs)) db.activityLogs = [];
  db.activityLogs.unshift(entry);
  if (db.activityLogs.length > MAX_ACTIVITY_LOGS) {
    db.activityLogs = db.activityLogs.slice(0, MAX_ACTIVITY_LOGS);
  }
  return entry;
}

export function getStorageMode(): string {
  if (isCloudDbEnabled()) return 'upstash-redis-cloud';
  return ENV.isVercel ? 'vercel-tmp-json' : 'local-persistent-json';
}

export function getSeatLockKey(tripId: string, travelDate: string): string {
  return `${tripId}::${travelDate}`;
}

export function getPendingHoldCabinsForTrip(
  db: DatabaseSchema,
  tripId: string,
  travelDate: string,
): string[] {
  const now = Date.now();
  const held = new Set<string>();
  for (const booking of db.bookings) {
    if (
      booking.tripId === tripId &&
      booking.travelDate === travelDate &&
      isActivePendingHold(booking, now)
    ) {
      for (const cabin of booking.cabins) {
        held.add(cabin);
      }
    }
  }
  return Array.from(held).sort();
}

export function getOccupiedCabinsForTrip(
  db: DatabaseSchema,
  tripId: string,
  travelDate: string,
  excludeTicketCode?: string,
): string[] {
  const now = Date.now();
  const trip = db.trips.find((t) => t.id === tripId);
  const occupied = new Set<string>(trip?.defaultBookedCabins ?? []);

  const lockKey = getSeatLockKey(tripId, travelDate);
  const adminLocks = db.lockedCabins?.[lockKey] ?? [];
  for (const cabin of adminLocks) {
    occupied.add(cabin);
  }

  for (const booking of db.bookings) {
    if (excludeTicketCode && booking.ticketCode === excludeTicketCode) continue;
    if (booking.tripId !== tripId || booking.travelDate !== travelDate) continue;

    if (isSettledConfirmedBooking(booking) || isActivePendingHold(booking, now)) {
      for (const cabin of booking.cabins) {
        occupied.add(cabin);
      }
    }
  }
  return Array.from(occupied).sort();
}
