import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { ENV } from '../config/env.js';
import {
  appendActivityLog,
  DEFAULT_SECURITY_CONFIG,
  getOccupiedCabinsForTrip,
  getPendingHoldCabinsForTrip,
  getSeatLockKey,
  getStorageMode,
  isActivePendingHold,
  isSettledConfirmedBooking,
  readDb,
  writeDb,
} from '../store/jsonStore.js';
import {
  DEFAULT_SYSTEM_SETTINGS,
  resolveSegmentPricing,
  VALID_CABIN_CODES,
} from '../store/seedData.js';
import {
  clearAllCryptoChannels,
  createEcdhChannel,
  decryptPayload,
  encryptPayload,
  getChannelKey,
  hashSecret,
  isEncryptedEnvelope,
  verifySecret,
} from '../utils/adminCrypto.js';
import type { AdminSecurityConfig, BookingTicket, DatabaseSchema, NewsArticle } from '../types/index.js';

export const adminRouter = Router();

const SERVER_STARTED_AT = Date.now();

// Strict anti-cache headers on all Admin API responses
adminRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Dynamic auth failure tracker (obeys db.security.maxFailedAttempts & lockoutMinutes)
interface FailureBucket {
  count: number;
  resetAt: number;
}
const gateFailureMap = new Map<string, FailureBucket>();
const loginFailureMap = new Map<string, FailureBucket>();

function countActiveLockedIps(maxAttempts: number): number {
  const now = Date.now();
  const locked = new Set<string>();
  for (const [ip, b] of gateFailureMap.entries()) {
    if (b.resetAt > now && b.count >= maxAttempts) locked.add(ip);
  }
  for (const [ip, b] of loginFailureMap.entries()) {
    if (b.resetAt > now && b.count >= maxAttempts) locked.add(ip);
  }
  return locked.size;
}

function checkFailureLockout(
  map: Map<string, FailureBucket>,
  ip: string,
  maxAttempts: number,
): { locked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cur = map.get(ip);
  if (!cur || cur.resetAt <= now) {
    if (cur) map.delete(ip);
    return { locked: false, retryAfterSec: 0 };
  }
  if (cur.count >= maxAttempts) {
    return { locked: true, retryAfterSec: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)) };
  }
  return { locked: false, retryAfterSec: 0 };
}

function recordFailureAttempt(
  map: Map<string, FailureBucket>,
  ip: string,
  lockoutMinutes: number,
): number {
  const now = Date.now();
  const windowMs = Math.max(1, lockoutMinutes) * 60 * 1000;
  const cur = map.get(ip);
  if (!cur || cur.resetAt <= now) {
    map.set(ip, { count: 1, resetAt: now + windowMs });
    return 1;
  }
  cur.count += 1;
  cur.resetAt = now + windowMs;
  return cur.count;
}

function getSecurityConfig(db: DatabaseSchema): AdminSecurityConfig {
  return {
    ...DEFAULT_SECURITY_CONFIG,
    ...(db.security ?? {}),
  };
}

function buildPublicSecurityPolicy(db: DatabaseSchema) {
  const sec = getSecurityConfig(db);
  return {
    hasCustomSecurityCode: Boolean(sec.securityCodeHash),
    hasCustomPassword: Boolean(sec.adminPasswordHash),
    maxFailedAttempts: sec.maxFailedAttempts,
    lockoutMinutes: sec.lockoutMinutes,
    idleTimeoutMinutes: sec.idleTimeoutMinutes,
    maskSensitiveUi: sec.maskSensitiveUi,
    tokenVersion: sec.tokenVersion,
    lockedIpCount: countActiveLockedIps(sec.maxFailedAttempts),
    e2eEncryptionActive: true,
    updatedAt: sec.updatedAt,
  };
}

// POST /api/admin/crypto/handshake
// Establishes ephemeral ECDH P-256 -> AES-256-GCM transport encryption channel (anti-DevTools F12 plaintext inspection)
adminRouter.post('/crypto/handshake', (req, res) => {
  const body = req.body as { clientPublicKey?: string };
  const clientPublicKey =
    typeof body.clientPublicKey === 'string' ? body.clientPublicKey.trim() : '';

  if (!clientPublicKey || clientPublicKey.length < 40) {
    res.status(400).json({ error: 'Khóa công khai ECDH không hợp lệ.' });
    return;
  }

  try {
    const db = readDb();
    const sec = getSecurityConfig(db);
    const channel = createEcdhChannel(clientPublicKey, sec.tokenVersion);
    res.json({ data: channel });
  } catch {
    res.status(400).json({ error: 'Không thể thiết lập kênh mã hóa AES-256-GCM.' });
  }
});

// Transparent AES-256-GCM Request Decryption & Response Encryption Middleware
adminRouter.use((req, res, next) => {
  if (req.path === '/crypto/handshake') {
    next();
    return;
  }

  const channelIdHeader = req.headers['x-admin-channel'];
  const channelId = typeof channelIdHeader === 'string' ? channelIdHeader.trim() : '';
  if (!channelId) {
    next();
    return;
  }

  const dbForChannel = readDb();
  const secForChannel = getSecurityConfig(dbForChannel);
  const aesKey = getChannelKey(channelId, secForChannel.tokenVersion);
  if (!aesKey) {
    res.status(428).json({
      error: 'Phiên mã hóa đã hết hạn, đang thiết lập lại kênh bảo mật...',
      code: 'CHANNEL_EXPIRED',
    });
    return;
  }

  // Decrypt incoming encrypted JSON body if provided
  if (req.body && isEncryptedEnvelope(req.body)) {
    try {
      req.body = decryptPayload(aesKey, req.body);
    } catch {
      res.status(400).json({ error: 'Không thể giải mã dữ liệu gửi lên (AES-256-GCM).' });
      return;
    }
  }

  // Wrap res.json to encrypt ALL outgoing Admin API responses into { enc: 1, iv, ct }
  const originalJson = res.json.bind(res);
  res.json = ((payload: unknown) => {
    try {
      res.setHeader('x-admin-encrypted', 'aes-256-gcm');
      return originalJson(encryptPayload(aesKey, payload));
    } catch {
      return originalJson(payload);
    }
  }) as Response['json'];

  next();
});

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function signGateToken(gateVersion: number): string {
  const payload = Buffer.from(
    JSON.stringify({
      scope: 'admin_gate',
      gv: gateVersion,
      nonce: crypto.randomBytes(8).toString('hex'),
      exp: Date.now() + 1000 * 60 * 5, // 5 minutes short-lived gate pass
    }),
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', ENV.adminTokenSecret)
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

function verifyGateToken(token: string, expectedGateVersion: number): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ENV.adminTokenSecret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      scope?: string;
      gv?: number;
      exp?: number;
    };
    return (
      decoded.scope === 'admin_gate' &&
      decoded.gv === expectedGateVersion &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function signAdminToken(username: string, tokenVersion = 1): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: 'admin',
      tv: tokenVersion,
      exp: Date.now() + 1000 * 60 * 60 * 8, // 8 hours shift expiry
    }),
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', ENV.adminTokenSecret)
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

export function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ENV.adminTokenSecret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      exp?: number;
      role?: string;
      tv?: number;
    };
    if (decoded.role !== 'admin' || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return false;
    }
    const db = readDb();
    const sec = getSecurityConfig(db);
    return (decoded.tv ?? 1) === sec.tokenVersion;
  } catch {
    return false;
  }
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: 'Phiên đăng nhập quản trị không hợp lệ hoặc đã hết hạn.' });
    return;
  }
  next();
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateTicketCode(existing: BookingTicket[]): string {
  const existingSet = new Set(existing.map((b) => b.ticketCode));
  for (let i = 0; i < 25; i++) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const code = `HH${num}`;
    if (!existingSet.has(code)) return code;
  }
  return `HH${Date.now().toString().slice(-6)}`;
}

// POST /api/admin/verify-gate
// Layer 1 Security Gate: requires secret system access code known only to system administrator
adminRouter.post('/verify-gate', (req, res) => {
  const db = readDb();
  const sec = getSecurityConfig(db);
  const ip = getClientIp(req);

  const lockStatus = checkFailureLockout(gateFailureMap, ip, sec.maxFailedAttempts);
  if (lockStatus.locked) {
    res.setHeader('Retry-After', String(lockStatus.retryAfterSec));
    res.status(429).json({
      error: `Bạn đã nhập sai mã bảo mật quá ${sec.maxFailedAttempts} lần. Cổng quản trị tạm khóa ${sec.lockoutMinutes} phút (còn ~${Math.ceil(lockStatus.retryAfterSec / 60)} phút).`,
    });
    return;
  }

  const body = req.body as { securityCode?: string };
  const securityCode = typeof body.securityCode === 'string' ? body.securityCode.trim() : '';
  const expectedSecret = sec.securityCodeHash || ENV.adminSecurityCode;

  if (!securityCode || !verifySecret(securityCode, expectedSecret)) {
    const failedCount = recordFailureAttempt(gateFailureMap, ip, sec.lockoutMinutes);
    const remaining = Math.max(0, sec.maxFailedAttempts - failedCount);
    appendActivityLog(
      db,
      'admin.gate_failed',
      `Cảnh báo: Nhập sai mã bảo mật cổng quản trị lần ${failedCount}/${sec.maxFailedAttempts} từ IP ${ip}`,
      'security',
    );
    writeDb(db);
    res.status(403).json({
      error:
        remaining > 0
          ? `Mã bảo mật không chính xác (còn ${remaining} lần thử trước khi tạm khóa ${sec.lockoutMinutes} phút).`
          : `Đã nhập sai ${sec.maxFailedAttempts} lần. Cổng quản trị đã tạm khóa ${sec.lockoutMinutes} phút.`,
    });
    return;
  }

  gateFailureMap.delete(ip);
  const gateToken = signGateToken(sec.gateVersion);
  appendActivityLog(db, 'admin.gate_passed', `Xác thực mã bảo mật quản trị thành công (${ip})`, 'security');
  writeDb(db);

  res.json({
    data: {
      gateToken,
      expiresInSeconds: 300,
    },
  });
});

// POST /api/admin/login
// Layer 2 Admin Credentials: strictly requires valid Layer 1 gateToken + valid credentials
adminRouter.post('/login', (req, res) => {
  const db = readDb();
  const sec = getSecurityConfig(db);
  const ip = getClientIp(req);

  const lockStatus = checkFailureLockout(loginFailureMap, ip, sec.maxFailedAttempts);
  if (lockStatus.locked) {
    res.setHeader('Retry-After', String(lockStatus.retryAfterSec));
    res.status(429).json({
      error: `Đăng nhập sai quá ${sec.maxFailedAttempts} lần. Vui lòng thử lại sau ~${Math.ceil(lockStatus.retryAfterSec / 60)} phút.`,
    });
    return;
  }

  const body = req.body as { username?: string; password?: string; gateToken?: string };
  const gateToken = typeof body.gateToken === 'string' ? body.gateToken.trim() : '';
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password.trim() : '';

  if (!gateToken || !verifyGateToken(gateToken, sec.gateVersion)) {
    res.status(403).json({
      error: 'Phiên mã bảo mật đã hết hạn hoặc bị thay đổi. Vui lòng nhập lại mã bảo mật hệ thống.',
    });
    return;
  }

  const validUser =
    verifySecret(username, ENV.adminUsername.toLowerCase()) || verifySecret(username, 'haiha');
  const expectedPass = sec.adminPasswordHash || ENV.adminPassword;
  const validPass = Boolean(password) && verifySecret(password, expectedPass);

  if (!validUser || !validPass) {
    const failedCount = recordFailureAttempt(loginFailureMap, ip, sec.lockoutMinutes);
    const remaining = Math.max(0, sec.maxFailedAttempts - failedCount);
    appendActivityLog(
      db,
      'admin.login_failed',
      `Đăng nhập quản trị thất bại lần ${failedCount}/${sec.maxFailedAttempts} (tài khoản: ${username || 'trống'}, IP: ${ip})`,
      'security',
    );
    writeDb(db);
    res.status(401).json({
      error:
        remaining > 0
          ? `Tài khoản hoặc mật khẩu quản trị không chính xác (còn ${remaining} lần thử).`
          : `Nhập sai ${sec.maxFailedAttempts} lần. Tài khoản tạm khóa ${sec.lockoutMinutes} phút.`,
    });
    return;
  }

  loginFailureMap.delete(ip);
  const resolvedUser = username || ENV.adminUsername;
  const token = signAdminToken(resolvedUser, sec.tokenVersion);
  appendActivityLog(db, 'admin.login', `Đăng nhập hệ thống quản trị thành công (${ip})`, resolvedUser);
  writeDb(db);

  res.json({
    data: {
      token,
      admin: {
        username: resolvedUser,
        displayName: 'Nguyễn Nhật Hải — Quản trị Nhà Xe Hải Hà',
        role: 'Quản trị viên',
      },
    },
  });
});

// Protect all routes below
adminRouter.use(requireAdminAuth);

// GET /api/admin/overview?date=YYYY-MM-DD
adminRouter.get('/overview', (req, res) => {
  const db = readDb();
  const targetDate =
    typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim())
      ? req.query.date.trim()
      : getTodayIso();

  const confirmedBookings = db.bookings.filter((b) => isSettledConfirmedBooking(b));
  const pendingPaymentBookings = db.bookings.filter((b) => isActivePendingHold(b));
  const cancelledBookings = db.bookings.filter(
    (b) => b.status === 'cancelled' || b.status === 'expired',
  );

  const totalRevenue = confirmedBookings.reduce((sum, b) => sum + b.totalPrice, 0);
  const totalBookedSeats = confirmedBookings.reduce((sum, b) => sum + b.cabins.length, 0);
  const dateRevenue = confirmedBookings
    .filter((b) => b.travelDate === targetDate)
    .reduce((sum, b) => sum + b.totalPrice, 0);

  const unreadContacts = db.contacts.filter((c) => (c.status ?? 'new') === 'new').length;

  const tripsStatus = db.trips.map((trip) => {
    const lockKey = getSeatLockKey(trip.id, targetDate);
    const adminLockedCabins = db.lockedCabins?.[lockKey] ?? [];
    const occupiedCabins = getOccupiedCabinsForTrip(db, trip.id, targetDate);
    const pendingHoldCabins = getPendingHoldCabinsForTrip(db, trip.id, targetDate);
    const tripDateBookings = confirmedBookings.filter(
      (b) => b.tripId === trip.id && b.travelDate === targetDate,
    );
    const onlineBookedCabins = tripDateBookings.flatMap((b) => b.cabins);
    const tripDateRevenue = tripDateBookings.reduce((sum, b) => sum + b.totalPrice, 0);

    return {
      ...trip,
      occupiedCabins,
      adminLockedCabins,
      onlineBookedCabins,
      pendingHoldCabins,
      availableCount: Math.max(0, trip.totalCabins - occupiedCabins.length),
      occupancyRate: Math.round((occupiedCabins.length / trip.totalCabins) * 100),
      dateBookingsCount: tripDateBookings.length,
      dateRevenue: tripDateRevenue,
    };
  });

  const totalCapacity = tripsStatus.reduce((sum, t) => sum + t.totalCabins, 0);
  const totalOccupiedForDate = tripsStatus.reduce((sum, t) => sum + t.occupiedCabins.length, 0);
  const occupancyRateForDate =
    totalCapacity > 0 ? Math.round((totalOccupiedForDate / totalCapacity) * 100) : 0;

  const qbDnConfirmed = confirmedBookings.filter((b) => b.direction === 'qb-dn');
  const dnQbConfirmed = confirmedBookings.filter((b) => b.direction === 'dn-qb');

  const dateMap = new Map<string, { date: string; revenue: number; tickets: number; seats: number }>();
  for (const b of confirmedBookings) {
    const existing = dateMap.get(b.travelDate) ?? {
      date: b.travelDate,
      revenue: 0,
      tickets: 0,
      seats: 0,
    };
    existing.revenue += b.totalPrice;
    existing.tickets += 1;
    existing.seats += b.cabins.length;
    dateMap.set(b.travelDate, existing);
  }
  const revenueByDate = Array.from(dateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-7);

  res.json({
    data: {
      selectedDate: targetDate,
      health: {
        status: 'ok',
        service: 'hai-ha-limousine-backend',
        runtime: ENV.isVercel ? 'vercel-serverless' : 'node',
        storageMode: getStorageMode(),
        uptimeSeconds: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
        timestamp: new Date().toISOString(),
        totalTrips: db.trips.length,
        totalNews: db.news.length,
      },
      kpis: {
        totalRevenue,
        dateRevenue,
        totalBookings: db.bookings.length,
        confirmedBookings: confirmedBookings.length,
        pendingPaymentBookings: pendingPaymentBookings.length,
        cancelledBookings: cancelledBookings.length,
        totalBookedSeats,
        occupancyRateForDate,
        totalContacts: db.contacts.length,
        unreadContacts,
      },
      revenueByDirection: {
        qbDn: {
          label: 'Quảng Bình → Đà Nẵng',
          revenue: qbDnConfirmed.reduce((s, b) => s + b.totalPrice, 0),
          tickets: qbDnConfirmed.length,
          seats: qbDnConfirmed.reduce((s, b) => s + b.cabins.length, 0),
        },
        dnQb: {
          label: 'Đà Nẵng → Quảng Bình',
          revenue: dnQbConfirmed.reduce((s, b) => s + b.totalPrice, 0),
          tickets: dnQbConfirmed.length,
          seats: dnQbConfirmed.reduce((s, b) => s + b.cabins.length, 0),
        },
      },
      revenueByDate,
      tripsStatus,
      bookings: db.bookings,
      contacts: db.contacts.map((c) => ({ ...c, status: c.status ?? 'new' })),
      news: db.news,
      lockedCabins: db.lockedCabins ?? {},
      settings: db.settings ?? DEFAULT_SYSTEM_SETTINGS,
      security: buildPublicSecurityPolicy(db),
      activityLogs: (db.activityLogs ?? []).slice(0, 40),
    },
  });
});

// POST /api/admin/bookings (Admin manual counter/hotline booking — bypasses onlineBookingEnabled lock)
adminRouter.post('/bookings', (req, res) => {
  const body = req.body as {
    tripId?: string;
    travelDate?: string;
    cabins?: unknown;
    passengerName?: string;
    passengerPhone?: string;
    passengerNote?: string;
    origin?: string;
    destination?: string;
  };

  const tripId = typeof body.tripId === 'string' ? body.tripId.trim() : '';
  const travelDate = typeof body.travelDate === 'string' ? body.travelDate.trim() : '';
  const passengerName = typeof body.passengerName === 'string' ? body.passengerName.trim() : '';
  const passengerPhone =
    typeof body.passengerPhone === 'string' ? body.passengerPhone.replace(/[\s.-]/g, '').trim() : '';
  const passengerNote =
    typeof body.passengerNote === 'string' ? body.passengerNote.trim() : undefined;

  if (!tripId || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    res.status(400).json({ error: 'Thông tin chuyến đi hoặc ngày khởi hành không hợp lệ.' });
    return;
  }
  if (passengerName.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên hành khách (tối thiểu 2 ký tự).' });
    return;
  }
  if (!/^0\d{9,10}$/.test(passengerPhone)) {
    res.status(400).json({ error: 'Số điện thoại không hợp lệ (10–11 chữ số, bắt đầu bằng 0).' });
    return;
  }
  if (!Array.isArray(body.cabins) || body.cabins.length === 0 || body.cabins.length > 6) {
    res.status(400).json({ error: 'Vui lòng chọn từ 1 đến 6 cabin hợp lệ.' });
    return;
  }

  const uniqueCabins = Array.from(
    new Set(body.cabins.filter((c): c is string => typeof c === 'string' && VALID_CABIN_CODES.has(c))),
  ).sort();
  if (uniqueCabins.length !== body.cabins.length) {
    res.status(400).json({ error: 'Mã cabin không hợp lệ hoặc bị trùng lặp.' });
    return;
  }

  const db = readDb();
  const trip = db.trips.find((t) => t.id === tripId);
  if (!trip) {
    res.status(404).json({ error: 'Không tìm thấy chuyến xe.' });
    return;
  }

  const occupied = new Set(getOccupiedCabinsForTrip(db, tripId, travelDate));
  const conflicts = uniqueCabins.filter((c) => occupied.has(c));
  if (conflicts.length > 0) {
    res.status(409).json({
      error: `Cabin ${conflicts.join(', ')} đã có người đặt hoặc đang bị khóa.`,
      conflicts,
    });
    return;
  }

  const segment = resolveSegmentPricing(body.origin, body.destination);
  const unitPrice = segment && segment.direction === trip.direction ? segment.price : trip.price;
  const routeLabel =
    segment && segment.direction === trip.direction
      ? segment.routeLabel
      : `${trip.pickupPoint} → ${trip.direction === 'qb-dn' ? 'Đà Nẵng' : 'Đồng Hới'}`;

  const newTicket: BookingTicket = {
    ticketCode: generateTicketCode(db.bookings),
    tripId: trip.id,
    direction: trip.direction,
    routeLabel,
    travelDate,
    departureTime: trip.departureTime,
    pickupPoint: segment && segment.direction === trip.direction ? segment.pickupLabel : trip.pickupPoint,
    dropoffPoint: segment && segment.direction === trip.direction ? segment.dropoffLabel : trip.dropoffPoint,
    vehicle: trip.vehicle,
    cabins: uniqueCabins,
    totalPrice: uniqueCabins.length * unitPrice,
    passengerName,
    passengerPhone,
    passengerNote: passengerNote ? `[Quầy/Tổng đài] ${passengerNote}` : '[Đặt tại quầy / Tổng đài]',
    status: 'confirmed',
    paymentMethod: 'counter',
    paymentStatus: 'paid',
    createdAt: new Date().toISOString(),
  };

  db.bookings.unshift(newTicket);
  appendActivityLog(
    db,
    'admin.booking.created',
    `Tạo vé ${newTicket.ticketCode} (${uniqueCabins.join(', ')}) cho ${passengerName} — ${routeLabel}`,
    'admin',
  );
  writeDb(db);

  res.status(201).json({ data: newTicket });
});

// PATCH /api/admin/settings
adminRouter.patch('/settings', (req, res) => {
  const db = readDb();
  const body = req.body as {
    onlineBookingEnabled?: boolean;
    onlineBookingNotice?: string;
    shuttleAreaNote?: string;
    ticketLookupUrl?: string;
    vietQrBankId?: string;
    vietQrAccountNo?: string;
    vietQrAccountName?: string;
    vietQrTemplate?: 'compact2' | 'compact' | 'qr_only' | 'print';
  };

  const validTemplates = new Set(['compact2', 'compact', 'qr_only', 'print']);
  const current = db.settings ?? { ...DEFAULT_SYSTEM_SETTINGS };
  const next = {
    ...current,
    ...(typeof body.onlineBookingEnabled === 'boolean'
      ? { onlineBookingEnabled: body.onlineBookingEnabled }
      : {}),
    ...(typeof body.onlineBookingNotice === 'string' && body.onlineBookingNotice.trim().length >= 5
      ? { onlineBookingNotice: body.onlineBookingNotice.trim() }
      : {}),
    ...(typeof body.shuttleAreaNote === 'string' && body.shuttleAreaNote.trim().length >= 5
      ? { shuttleAreaNote: body.shuttleAreaNote.trim() }
      : {}),
    ...(typeof body.ticketLookupUrl === 'string' && body.ticketLookupUrl.trim().startsWith('http')
      ? { ticketLookupUrl: body.ticketLookupUrl.trim() }
      : {}),
    ...(typeof body.vietQrBankId === 'string' && /^[A-Za-z0-9]{2,15}$/.test(body.vietQrBankId.trim())
      ? { vietQrBankId: body.vietQrBankId.trim().toUpperCase() }
      : {}),
    ...(typeof body.vietQrAccountNo === 'string' && /^[A-Za-z0-9]{4,30}$/.test(body.vietQrAccountNo.trim())
      ? { vietQrAccountNo: body.vietQrAccountNo.trim() }
      : {}),
    ...(typeof body.vietQrAccountName === 'string' && body.vietQrAccountName.trim().length >= 2
      ? { vietQrAccountName: body.vietQrAccountName.trim().toUpperCase() }
      : {}),
    ...(typeof body.vietQrTemplate === 'string' && validTemplates.has(body.vietQrTemplate)
      ? { vietQrTemplate: body.vietQrTemplate }
      : {}),
    updatedAt: new Date().toISOString(),
  };

  db.settings = next;
  const logDetail =
    typeof body.onlineBookingEnabled === 'boolean'
      ? body.onlineBookingEnabled
        ? 'Đã BẬT chế độ bán vé online trên website'
        : 'Đã TẮT chế độ bán vé online trên website'
      : body.vietQrBankId || body.vietQrAccountNo
        ? `Cập nhật tài khoản nhận tiền VietQR (${next.vietQrBankId} - ${next.vietQrAccountNo})`
        : 'Cập nhật nội dung thông báo cấu hình hệ thống';

  appendActivityLog(db, 'admin.settings.updated', logDetail, 'admin');
  writeDb(db);
  res.json({ data: next });
});

// PATCH /api/admin/bookings/:ticketCode/payment
adminRouter.patch('/bookings/:ticketCode/payment', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const paymentStatus = (req.body as { paymentStatus?: string }).paymentStatus;

  if (
    paymentStatus !== 'unpaid' &&
    paymentStatus !== 'pending_verification' &&
    paymentStatus !== 'paid'
  ) {
    res.status(400).json({ error: 'Trạng thái thanh toán không hợp lệ.' });
    return;
  }

  const booking = db.bookings.find((b) => b.ticketCode === target);
  if (!booking) {
    res.status(404).json({ error: `Không tìm thấy mã vé ${target}.` });
    return;
  }

  if (paymentStatus === 'paid') {
    // If reactivating an expired/cancelled hold, verify seats are still free
    if (booking.status === 'expired' || booking.status === 'cancelled') {
      const occupiedNow = new Set(
        getOccupiedCabinsForTrip(db, booking.tripId, booking.travelDate, booking.ticketCode),
      );
      const conflicts = booking.cabins.filter((c) => occupiedNow.has(c));
      if (conflicts.length > 0) {
        res.status(409).json({
          error: `Không thể duyệt vé ${target} vì cabin ${conflicts.join(', ')} đã có khách khác đặt sau khi hết hạn giữ chỗ.`,
        });
        return;
      }
    }
    booking.status = 'confirmed';
    booking.paymentStatus = 'paid';
    booking.holdExpiresAt = undefined;
    booking.paidAt = new Date().toISOString();
    if (!booking.transactionRef) booking.transactionRef = `ADMIN-${Date.now().toString().slice(-6)}`;
  } else {
    booking.paymentStatus = paymentStatus;
    booking.paidAt = undefined;
  }
  appendActivityLog(
    db,
    'admin.booking.payment',
    `Cập nhật thanh toán vé ${target}: ${
      paymentStatus === 'paid'
        ? 'Đã thanh toán'
        : paymentStatus === 'pending_verification'
          ? 'Chờ xác nhận CK'
          : 'Chưa thanh toán'
    }`,
    'admin',
  );
  writeDb(db);
  res.json({ data: booking });
});

// PATCH /api/admin/bookings/:ticketCode/status
adminRouter.patch('/bookings/:ticketCode/status', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const status = (req.body as { status?: string }).status;

  if (status !== 'confirmed' && status !== 'cancelled') {
    res.status(400).json({ error: 'Trạng thái vé không hợp lệ.' });
    return;
  }

  const booking = db.bookings.find((b) => b.ticketCode === target);
  if (!booking) {
    res.status(404).json({ error: `Không tìm thấy mã vé ${target}.` });
    return;
  }

  if (status === 'confirmed') {
    if (booking.status === 'pending_payment' || booking.paymentStatus === 'unpaid') {
      res.status(400).json({
        error: `Vé ${target} chưa thanh toán. Vui lòng dùng nút "Duyệt thu tiền" sau khi xác nhận tiền đã vào MB Bank.`,
      });
      return;
    }
    // Check seat conflict before reactivating a cancelled/expired ticket
    const occupiedNow = new Set(
      getOccupiedCabinsForTrip(db, booking.tripId, booking.travelDate, booking.ticketCode),
    );
    const conflicts = booking.cabins.filter((c) => occupiedNow.has(c));
    if (conflicts.length > 0) {
      res.status(409).json({
        error: `Không thể khôi phục vé ${target} vì cabin ${conflicts.join(', ')} đã có hành khách khác đặt.`,
      });
      return;
    }
  }

  booking.status = status;
  if (status === 'cancelled') {
    booking.holdExpiresAt = undefined;
  }
  appendActivityLog(
    db,
    'admin.booking.status',
    `Đổi trạng thái vé ${target} thành ${status === 'confirmed' ? 'Đã xác nhận' : 'Đã hủy'}`,
    'admin',
  );
  writeDb(db);
  res.json({ data: booking });
});

// DELETE /api/admin/bookings/:ticketCode
adminRouter.delete('/bookings/:ticketCode', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const before = db.bookings.length;
  db.bookings = db.bookings.filter((b) => b.ticketCode !== target);
  if (db.bookings.length === before) {
    res.status(404).json({ error: `Không tìm thấy mã vé ${target}.` });
    return;
  }
  appendActivityLog(db, 'admin.booking.deleted', `Xóa vĩnh viễn mã vé ${target}`, 'admin');
  writeDb(db);
  res.json({ data: { deleted: target } });
});

// PATCH /api/admin/trips/:tripId
adminRouter.patch('/trips/:tripId', (req, res) => {
  const db = readDb();
  const trip = db.trips.find((t) => t.id === req.params.tripId);
  if (!trip) {
    res.status(404).json({ error: 'Không tìm thấy chuyến xe.' });
    return;
  }

  const body = req.body as {
    price?: number;
    departureTime?: string;
    arrivalEstimate?: string;
    pickupPoint?: string;
    dropoffPoint?: string;
    vehicle?: string;
  };

  if (typeof body.price === 'number' && body.price >= 50000 && body.price <= 5000000) {
    trip.price = Math.round(body.price);
  }
  if (typeof body.departureTime === 'string' && /^\d{2}:\d{2}$/.test(body.departureTime.trim())) {
    trip.departureTime = body.departureTime.trim();
  }
  if (
    typeof body.arrivalEstimate === 'string' &&
    /^\d{2}:\d{2}$/.test(body.arrivalEstimate.trim())
  ) {
    trip.arrivalEstimate = body.arrivalEstimate.trim();
  }
  if (typeof body.pickupPoint === 'string' && body.pickupPoint.trim().length >= 2) {
    trip.pickupPoint = body.pickupPoint.trim();
  }
  if (typeof body.dropoffPoint === 'string' && body.dropoffPoint.trim().length >= 2) {
    trip.dropoffPoint = body.dropoffPoint.trim();
  }
  if (typeof body.vehicle === 'string' && body.vehicle.trim().length >= 2) {
    trip.vehicle = body.vehicle.trim();
  }

  appendActivityLog(
    db,
    'admin.trip.updated',
    `Cập nhật chuyến ${trip.pickupPoint} (${trip.departureTime}) — Giá ${trip.price.toLocaleString('vi-VN')}đ`,
    'admin',
  );
  writeDb(db);
  res.json({ data: trip });
});

// POST /api/admin/trips/:tripId/toggle-seat
adminRouter.post('/trips/:tripId/toggle-seat', (req, res) => {
  const db = readDb();
  const trip = db.trips.find((t) => t.id === req.params.tripId);
  if (!trip) {
    res.status(404).json({ error: 'Không tìm thấy chuyến xe.' });
    return;
  }

  const body = req.body as { travelDate?: string; cabin?: string };
  const travelDate = typeof body.travelDate === 'string' ? body.travelDate.trim() : '';
  const cabin = typeof body.cabin === 'string' ? body.cabin.trim().toUpperCase() : '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate) || !VALID_CABIN_CODES.has(cabin)) {
    res.status(400).json({ error: 'Ngày khởi hành hoặc mã cabin không hợp lệ.' });
    return;
  }

  const bookedByCustomer = db.bookings.some(
    (b) =>
      b.status === 'confirmed' &&
      b.tripId === trip.id &&
      b.travelDate === travelDate &&
      b.cabins.includes(cabin),
  );
  if (bookedByCustomer) {
    res.status(409).json({
      error: `Cabin ${cabin} đang thuộc đơn đặt vé của khách. Hãy hủy vé ở mục Quản lý vé nếu cần mở lại.`,
    });
    return;
  }

  if (!db.lockedCabins) db.lockedCabins = {};
  const lockKey = getSeatLockKey(trip.id, travelDate);
  const currentLocks = new Set<string>(db.lockedCabins[lockKey] ?? []);

  let action: 'locked' | 'unlocked';
  if (trip.defaultBookedCabins.includes(cabin)) {
    trip.defaultBookedCabins = trip.defaultBookedCabins.filter((c) => c !== cabin);
    currentLocks.delete(cabin);
    action = 'unlocked';
  } else if (currentLocks.has(cabin)) {
    currentLocks.delete(cabin);
    action = 'unlocked';
  } else {
    currentLocks.add(cabin);
    action = 'locked';
  }

  db.lockedCabins[lockKey] = Array.from(currentLocks).sort();
  appendActivityLog(
    db,
    'admin.seat.toggled',
    `${action === 'locked' ? 'Khóa' : 'Mở khóa'} cabin ${cabin} chuyến ${trip.departureTime} (${trip.pickupPoint}) ngày ${travelDate}`,
    'admin',
  );
  writeDb(db);

  res.json({
    data: {
      tripId: trip.id,
      travelDate,
      cabin,
      action,
      adminLockedCabins: db.lockedCabins[lockKey],
      occupiedCabins: getOccupiedCabinsForTrip(db, trip.id, travelDate),
    },
  });
});

// PATCH /api/admin/contacts/:id/status
adminRouter.patch('/contacts/:id/status', (req, res) => {
  const db = readDb();
  const status = (req.body as { status?: string }).status;
  if (status !== 'new' && status !== 'resolved') {
    res.status(400).json({ error: 'Trạng thái liên hệ không hợp lệ.' });
    return;
  }
  const contact = db.contacts.find((c) => c.id === req.params.id);
  if (!contact) {
    res.status(404).json({ error: 'Không tìm thấy yêu cầu liên hệ.' });
    return;
  }
  contact.status = status;
  appendActivityLog(
    db,
    'admin.contact.status',
    `Đánh dấu liên hệ ${contact.name} (${contact.phone}) là ${status === 'resolved' ? 'Đã xử lý' : 'Chờ xử lý'}`,
    'admin',
  );
  writeDb(db);
  res.json({ data: contact });
});

// DELETE /api/admin/contacts/:id
adminRouter.delete('/contacts/:id', (req, res) => {
  const db = readDb();
  const before = db.contacts.length;
  db.contacts = db.contacts.filter((c) => c.id !== req.params.id);
  if (db.contacts.length === before) {
    res.status(404).json({ error: 'Không tìm thấy yêu cầu liên hệ.' });
    return;
  }
  appendActivityLog(db, 'admin.contact.deleted', `Xóa yêu cầu liên hệ ${req.params.id}`, 'admin');
  writeDb(db);
  res.json({ data: { deleted: req.params.id } });
});

// POST /api/admin/news
adminRouter.post('/news', (req, res) => {
  const body = req.body as {
    title?: string;
    category?: string;
    image?: string;
    excerpt?: string;
    content?: string;
  };

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const category =
    typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'Thông báo';
  const image =
    typeof body.image === 'string' && body.image.trim()
      ? body.image.trim()
      : '/images/news-limousine-vip.jpg';
  const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';

  if (title.length < 5) {
    res.status(400).json({ error: 'Tiêu đề bài viết phải có ít nhất 5 ký tự.' });
    return;
  }
  if (excerpt.length < 10) {
    res.status(400).json({ error: 'Mô tả ngắn phải có ít nhất 10 ký tự.' });
    return;
  }

  const now = new Date();
  const dateStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  const paragraphs = (content || excerpt)
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const slug = `tin-${Date.now()}`;
  const article: NewsArticle = {
    id: slug,
    title,
    date: dateStr,
    category,
    image,
    excerpt,
    paragraphs,
  };

  const db = readDb();
  db.news.unshift(article);
  appendActivityLog(db, 'admin.news.created', `Đăng bài viết: ${title}`, 'admin');
  writeDb(db);
  res.status(201).json({ data: article });
});

// DELETE /api/admin/news/:id
adminRouter.delete('/news/:id', (req, res) => {
  const db = readDb();
  const before = db.news.length;
  db.news = db.news.filter((n) => n.id !== req.params.id);
  if (db.news.length === before) {
    res.status(404).json({ error: 'Không tìm thấy bài viết.' });
    return;
  }
  appendActivityLog(db, 'admin.news.deleted', `Xóa bài viết ${req.params.id}`, 'admin');
  writeDb(db);
  res.json({ data: { deleted: req.params.id } });
});

// ==================== ADMIN SECURITY CENTER ROUTES ====================

// GET /api/admin/security
adminRouter.get('/security', (_req, res) => {
  const db = readDb();
  res.json({ data: buildPublicSecurityPolicy(db) });
});

// PATCH /api/admin/security/code — Change Layer 1 Security Gate Code (stored strictly as salted scrypt hash)
adminRouter.patch('/security/code', (req, res) => {
  const body = req.body as { currentSecret?: string; newSecurityCode?: string };
  const currentSecret = typeof body.currentSecret === 'string' ? body.currentSecret.trim() : '';
  const newCode = typeof body.newSecurityCode === 'string' ? body.newSecurityCode.trim() : '';

  if (newCode.length < 8 || newCode.length > 64) {
    res.status(400).json({ error: 'Mã bảo mật mới phải dài từ 8 đến 64 ký tự.' });
    return;
  }

  const db = readDb();
  const sec = getSecurityConfig(db);
  const expectedCurrentCode = sec.securityCodeHash || ENV.adminSecurityCode;
  const expectedCurrentPass = sec.adminPasswordHash || ENV.adminPassword;

  // Verify either current Layer 1 code OR current Admin password for authorization
  const authorized =
    Boolean(currentSecret) &&
    (verifySecret(currentSecret, expectedCurrentCode) ||
      verifySecret(currentSecret, expectedCurrentPass));

  if (!authorized) {
    appendActivityLog(
      db,
      'admin.security.code_change_denied',
      'Từ chối đổi mã bảo mật Bước 1 do sai xác thực hiện tại',
      'security',
    );
    writeDb(db);
    res.status(403).json({ error: 'Mã bảo mật hiện tại (hoặc mật khẩu quản trị) không chính xác.' });
    return;
  }

  db.security = {
    ...sec,
    securityCodeHash: hashSecret(newCode),
    gateVersion: sec.gateVersion + 1,
    updatedAt: new Date().toISOString(),
  };

  appendActivityLog(
    db,
    'admin.security.code_updated',
    'Đã cập nhật Mã bảo mật Bước 1 (lưu dưới dạng mã băm scrypt một chiều)',
    'security',
  );
  writeDb(db);

  res.json({ data: buildPublicSecurityPolicy(db) });
});

// PATCH /api/admin/security/password — Change Layer 2 Admin Password (stored strictly as salted scrypt hash)
adminRouter.patch('/security/password', (req, res) => {
  const body = req.body as { currentPassword?: string; newPassword?: string };
  const currentPassword =
    typeof body.currentPassword === 'string' ? body.currentPassword.trim() : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';

  if (newPassword.length < 8 || newPassword.length > 64) {
    res.status(400).json({ error: 'Mật khẩu quản trị mới phải dài từ 8 đến 64 ký tự.' });
    return;
  }

  const db = readDb();
  const sec = getSecurityConfig(db);
  const expectedCurrentPass = sec.adminPasswordHash || ENV.adminPassword;

  if (!currentPassword || !verifySecret(currentPassword, expectedCurrentPass)) {
    appendActivityLog(
      db,
      'admin.security.password_change_denied',
      'Từ chối đổi mật khẩu quản trị do sai mật khẩu hiện tại',
      'security',
    );
    writeDb(db);
    res.status(403).json({ error: 'Mật khẩu quản trị hiện tại không chính xác.' });
    return;
  }

  db.security = {
    ...sec,
    adminPasswordHash: hashSecret(newPassword),
    updatedAt: new Date().toISOString(),
  };

  appendActivityLog(
    db,
    'admin.security.password_updated',
    'Đã cập nhật Mật khẩu tài khoản quản trị (lưu dạng băm scrypt)',
    'security',
  );
  writeDb(db);

  res.json({ data: buildPublicSecurityPolicy(db) });
});

// PATCH /api/admin/security/policy — Update lockout & privacy settings
adminRouter.patch('/security/policy', (req, res) => {
  const body = req.body as {
    maxFailedAttempts?: number;
    lockoutMinutes?: number;
    idleTimeoutMinutes?: number;
    maskSensitiveUi?: boolean;
  };

  const db = readDb();
  const sec = getSecurityConfig(db);

  const nextMax =
    typeof body.maxFailedAttempts === 'number' &&
    body.maxFailedAttempts >= 3 &&
    body.maxFailedAttempts <= 15
      ? Math.round(body.maxFailedAttempts)
      : sec.maxFailedAttempts;

  const nextLockout =
    typeof body.lockoutMinutes === 'number' &&
    body.lockoutMinutes >= 5 &&
    body.lockoutMinutes <= 120
      ? Math.round(body.lockoutMinutes)
      : sec.lockoutMinutes;

  const nextIdle =
    typeof body.idleTimeoutMinutes === 'number' &&
    body.idleTimeoutMinutes >= 5 &&
    body.idleTimeoutMinutes <= 120
      ? Math.round(body.idleTimeoutMinutes)
      : sec.idleTimeoutMinutes;

  const nextMask =
    typeof body.maskSensitiveUi === 'boolean' ? body.maskSensitiveUi : sec.maskSensitiveUi;

  db.security = {
    ...sec,
    maxFailedAttempts: nextMax,
    lockoutMinutes: nextLockout,
    idleTimeoutMinutes: nextIdle,
    maskSensitiveUi: nextMask,
    updatedAt: new Date().toISOString(),
  };

  appendActivityLog(
    db,
    'admin.security.policy_updated',
    `Cập nhật chính sách bảo mật (Khóa sau ${nextMax} lần sai / ${nextLockout}p · Tự đăng xuất ${nextIdle}p · Che PII: ${nextMask ? 'BẬT' : 'TẮT'})`,
    'security',
  );
  writeDb(db);

  res.json({ data: buildPublicSecurityPolicy(db) });
});

// POST /api/admin/security/revoke-sessions — Invalidate ALL active admin tokens & crypto channels immediately
adminRouter.post('/security/revoke-sessions', (_req, res) => {
  const db = readDb();
  const sec = getSecurityConfig(db);
  db.security = {
    ...sec,
    tokenVersion: sec.tokenVersion + 1,
    gateVersion: sec.gateVersion + 1,
    updatedAt: new Date().toISOString(),
  };
  clearAllCryptoChannels();
  appendActivityLog(
    db,
    'admin.security.sessions_revoked',
    'Đã thu hồi toàn bộ phiên đăng nhập quản trị và làm mới khóa mã hóa trên mọi thiết bị',
    'security',
  );
  writeDb(db);

  res.json({ data: { revoked: true, tokenVersion: db.security.tokenVersion } });
});

// POST /api/admin/security/clear-lockouts — Clear temporary IP lockouts
adminRouter.post('/security/clear-lockouts', (_req, res) => {
  const cleared = gateFailureMap.size + loginFailureMap.size;
  gateFailureMap.clear();
  loginFailureMap.clear();
  const db = readDb();
  appendActivityLog(
    db,
    'admin.security.lockouts_cleared',
    `Đã gỡ khóa tạm thời cho ${cleared} bản ghi IP`,
    'security',
  );
  writeDb(db);

  res.json({ data: { cleared, security: buildPublicSecurityPolicy(db) } });
});
