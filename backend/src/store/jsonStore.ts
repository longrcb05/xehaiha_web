import fs from 'node:fs';
import path from 'node:path';
import { ENV } from '../config/env.js';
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

function atomicWriteFile(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tmpPath, content, 'utf-8');
    fs.renameSync(tmpPath, filePath);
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

export function readDb(): DatabaseSchema {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(ENV.dataFile, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const db: DatabaseSchema = {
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

    if (purgeExpiredHolds(db)) {
      atomicWriteFile(ENV.dataFile, JSON.stringify(db, null, 2));
    }

    return db;
  } catch {
    try {
      if (fs.existsSync(ENV.dataFile)) {
        fs.copyFileSync(ENV.dataFile, `${ENV.dataFile}.corrupt.${Date.now()}.bak`);
      }
    } catch {
      // ignore backup error
    }
    const fresh = buildFreshDb();
    atomicWriteFile(ENV.dataFile, JSON.stringify(fresh, null, 2));
    return fresh;
  }
}

export function writeDb(data: DatabaseSchema): void {
  ensureStoreFile();
  atomicWriteFile(ENV.dataFile, JSON.stringify(data, null, 2));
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
