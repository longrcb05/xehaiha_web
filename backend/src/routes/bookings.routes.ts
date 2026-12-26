import { Router } from 'express';
import { createRateLimiter } from '../middleware/security.js';
import {
  appendActivityLog,
  getOccupiedCabinsForTrip,
  isSettledConfirmedBooking,
  readDb,
  writeDb,
} from '../store/jsonStore.js';
import { resolveSegmentPricing, VALID_CABIN_CODES } from '../store/seedData.js';
import {
  getVietnamNowParts,
  isDeparturePastInVietnam,
  resolveStopDepartureForTrip,
} from '../utils/scheduleTime.js';
import { verifyAdminToken } from './admin.routes.js';
import type { BookingTicket } from '../types/index.js';

export const bookingsRouter = Router();

const HOLD_DURATION_MS = 10 * 60 * 1000; // 10 minutes strict temporary hold

const bookingCreateRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Bạn thao tác đặt vé quá nhanh. Vui lòng thử lại sau ít phút hoặc gọi 0905.619.619.',
});

function getTodayIso(): string {
  return getVietnamNowParts().todayIso;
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

// GET /api/bookings?q=...&phone=...&code=...
// Protects passenger PII and excludes unpaid temporary holds from public lookup
bookingsRouter.get('/', (req, res) => {
  const db = readDb();
  const q =
    typeof req.query.q === 'string'
      ? req.query.q.trim().toLowerCase().replace(/[\s.-]/g, '')
      : '';
  const phone =
    typeof req.query.phone === 'string' ? req.query.phone.trim().replace(/[\s.-]/g, '') : '';
  const code = typeof req.query.code === 'string' ? req.query.code.trim().toLowerCase() : '';

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const isAdmin = Boolean(bearerToken && verifyAdminToken(bearerToken));

  if (!q && !phone && !code) {
    res.json({ data: isAdmin ? db.bookings : [] });
    return;
  }

  let results = isAdmin
    ? db.bookings
    : db.bookings.filter((b) => isSettledConfirmedBooking(b) || b.status === 'cancelled');

  if (q) {
    results = results.filter((b) => {
      const bCode = b.ticketCode.toLowerCase();
      const bPhone = b.passengerPhone.replace(/[\s.-]/g, '');
      return bCode === q || bCode.includes(q) || bPhone.includes(q);
    });
  } else {
    results = results.filter((b) => {
      const matchCode = !code || b.ticketCode.toLowerCase().includes(code);
      const matchPhone = !phone || b.passengerPhone.replace(/[\s.-]/g, '').includes(phone);
      return matchCode && matchPhone;
    });
  }

  res.json({ data: results });
});

// GET /api/bookings/:ticketCode/payment-status
// Lightweight public polling endpoint for VietQR auto-confirmation (no PII exposed)
bookingsRouter.get('/:ticketCode/payment-status', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const booking = db.bookings.find((b) => b.ticketCode === target);
  if (!booking) {
    res.status(404).json({ error: `Phiên giữ chỗ ${target} đã hết hạn hoặc bị hủy.` });
    return;
  }
  res.json({
    data: {
      ticketCode: booking.ticketCode,
      status: booking.status,
      paymentStatus: booking.paymentStatus ?? 'unpaid',
      holdExpiresAt: booking.holdExpiresAt ?? null,
      paidAt: booking.paidAt ?? null,
      transactionRef: booking.transactionRef ?? null,
    },
  });
});

// GET /api/bookings/:ticketCode
// Requires either Admin Bearer token OR matching ?phone=... to protect passenger PII
bookingsRouter.get('/:ticketCode', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const booking = db.bookings.find((b) => b.ticketCode === target);
  if (!booking) {
    res.status(404).json({ error: `Không tìm thấy mã vé ${target}.` });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const isAdmin = Boolean(bearerToken && verifyAdminToken(bearerToken));
  const queryPhone =
    typeof req.query.phone === 'string' ? req.query.phone.replace(/[\s.-]/g, '').trim() : '';
  const bookingPhone = booking.passengerPhone.replace(/[\s.-]/g, '');

  if (!isAdmin && (!queryPhone || queryPhone !== bookingPhone)) {
    res.status(403).json({
      error: 'Vui lòng cung cấp đúng số điện thoại đặt vé để xem thông tin chi tiết.',
    });
    return;
  }

  res.json({ data: booking });
});

// POST /api/bookings
// Creates a STRICT temporary hold (`status: 'pending_payment'`) that expires in 10 minutes.
// Seat is NEVER confirmed or counted as revenue until actual VietQR payment is verified.
bookingsRouter.post('/', bookingCreateRateLimit, (req, res) => {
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
    typeof body.passengerNote === 'string' ? body.passengerNote.trim().slice(0, 400) : undefined;

  if (!tripId || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    res.status(400).json({ error: 'Thông tin chuyến đi hoặc ngày khởi hành không hợp lệ.' });
    return;
  }

  if (travelDate < getTodayIso()) {
    res.status(400).json({ error: 'Không thể đặt vé cho ngày trong quá khứ.' });
    return;
  }

  if (passengerName.length < 2 || passengerName.length > 100) {
    res.status(400).json({ error: 'Vui lòng nhập họ và tên hành khách (2–100 ký tự).' });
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
    res.status(400).json({ error: 'Danh sách mã cabin không hợp lệ hoặc bị trùng lặp.' });
    return;
  }

  const db = readDb();
  if (db.settings && db.settings.onlineBookingEnabled === false) {
    res.status(403).json({
      error:
        db.settings.onlineBookingNotice ||
        'Hệ thống tạm ngưng đặt vé online. Quý khách vui lòng gọi Tổng đài 0905.619.619.',
    });
    return;
  }

  const trip = db.trips.find((t) => t.id === tripId);
  if (!trip) {
    res.status(404).json({ error: 'Không tìm thấy chuyến xe tương ứng.' });
    return;
  }

  // Anti-hoarding: release any existing unpaid pending_payment holds by the same phone number
  // before checking conflicts, so 1 phone number can hold at most 1 active unpaid checkout session.
  const previousHolds = db.bookings.filter(
    (b) =>
      b.status === 'pending_payment' &&
      b.paymentStatus !== 'paid' &&
      b.passengerPhone.replace(/[\s.-]/g, '') === passengerPhone,
  );
  if (previousHolds.length > 0) {
    const prevCodes = new Set(previousHolds.map((h) => h.ticketCode));
    db.bookings = db.bookings.filter((b) => !prevCodes.has(b.ticketCode));
    for (const oldHold of previousHolds) {
      appendActivityLog(
        db,
        'booking.hold_replaced',
        `Tự động hủy giữ chỗ cũ chưa thanh toán ${oldHold.ticketCode} (${oldHold.cabins.join(', ')}) khi SĐT ${passengerPhone} tạo phiên mới`,
        'hệ thống',
      );
    }
  }

  const occupied = new Set(getOccupiedCabinsForTrip(db, tripId, travelDate));
  const conflicts = uniqueCabins.filter((c) => occupied.has(c));
  if (conflicts.length > 0) {
    res.status(409).json({
      error: `Cabin ${conflicts.join(', ')} đã có người đặt hoặc đang được giữ chỗ. Vui lòng chọn cabin khác.`,
      conflicts,
    });
    return;
  }

  const segment = resolveSegmentPricing(body.origin, body.destination);
  const stopInfo = resolveStopDepartureForTrip(trip, body.origin, travelDate);

  const unitPrice = segment && segment.direction === trip.direction ? segment.price : trip.price;
  const routeLabel =
    segment && segment.direction === trip.direction
      ? segment.routeLabel
      : `${trip.pickupPoint} → ${trip.direction === 'qb-dn' ? 'Đà Nẵng' : 'Đồng Hới'}`;
  const resolvedPickup =
    body.origin && body.origin.trim()
      ? stopInfo.pickupLabel
      : segment && segment.direction === trip.direction
        ? segment.pickupLabel
        : trip.pickupPoint;
  const resolvedDropoff =
    segment && segment.direction === trip.direction ? segment.dropoffLabel : trip.dropoffPoint;
  const resolvedDepartureTime = stopInfo.time;

  if (isDeparturePastInVietnam(travelDate, resolvedDepartureTime)) {
    res.status(400).json({
      error: `Chuyến ${resolvedDepartureTime} ngày ${travelDate.split('-').reverse().join('/')} đã quá giờ khởi hành. Quý khách vui lòng chọn chuyến chạy sau hoặc ngày mai.`,
    });
    return;
  }

  const newHold: BookingTicket = {
    ticketCode: generateTicketCode(db.bookings),
    tripId: trip.id,
    direction: trip.direction,
    routeLabel,
    travelDate,
    departureTime: resolvedDepartureTime,
    pickupPoint: resolvedPickup,
    dropoffPoint: resolvedDropoff,
    vehicle: trip.vehicle,
    cabins: uniqueCabins,
    totalPrice: uniqueCabins.length * unitPrice,
    passengerName,
    passengerPhone,
    passengerNote: passengerNote || undefined,
    status: 'pending_payment',
    paymentMethod: 'vietqr',
    paymentStatus: 'unpaid',
    holdExpiresAt: new Date(Date.now() + HOLD_DURATION_MS).toISOString(),
    createdAt: new Date().toISOString(),
  };

  db.bookings.unshift(newHold);
  appendActivityLog(
    db,
    'booking.hold_created',
    `Giữ chỗ tạm 10 phút: ${passengerName} (${passengerPhone}) — ${uniqueCabins.join(', ')} (${routeLabel}, ${travelDate} ${trip.departureTime})`,
    'khách hàng',
  );
  writeDb(db);

  res.status(201).json({ data: newHold });
});

// PATCH /api/bookings/:ticketCode/cancel
// Strictly prevents unauthorized cancellation of paid tickets without admin auth
bookingsRouter.patch('/:ticketCode/cancel', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const booking = db.bookings.find((b) => b.ticketCode === target);

  if (!booking) {
    res.status(404).json({ error: `Không tìm thấy mã vé ${target}.` });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const isAdmin = Boolean(bearerToken && verifyAdminToken(bearerToken));

  if (!isAdmin && booking.paymentStatus === 'paid') {
    res.status(403).json({
      error:
        'Vé đã thanh toán không thể tự hủy trực tuyến. Vui lòng liên hệ Tổng đài 0905.619.619 để được hỗ trợ.',
    });
    return;
  }

  if (booking.status === 'cancelled' || booking.status === 'expired') {
    res.json({ data: booking });
    return;
  }

  booking.status = 'cancelled';
  booking.holdExpiresAt = undefined;
  appendActivityLog(db, 'booking.cancelled', `Hủy mã vé ${target}`, isAdmin ? 'admin' : 'khách hàng');
  writeDb(db);

  res.json({ data: booking });
});

// POST /api/bookings/:ticketCode/support-request
// Read-only alert for desk staff when customer says they transferred money but screen hasn't updated.
// STRICTLY DOES NOT confirm seat, DOES NOT mark paid, and DOES NOT remove holdExpiresAt!
bookingsRouter.post('/:ticketCode/support-request', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const booking = db.bookings.find((b) => b.ticketCode === target);

  if (!booking) {
    res.status(404).json({ error: `Không tìm thấy phiên giữ chỗ ${target}.` });
    return;
  }

  if (booking.paymentStatus !== 'paid' && !booking.supportRequestedAt) {
    booking.supportRequestedAt = new Date().toISOString();
    appendActivityLog(
      db,
      'booking.support_requested',
      `Khách ${booking.passengerName} (${booking.passengerPhone}) mở hỗ trợ kiểm tra CK cho mã ${target} (${booking.totalPrice.toLocaleString('vi-VN')}đ) — CHƯA XÁC NHẬN TIỀN`,
      'khách hàng',
    );
    writeDb(db);
  }

  res.json({
    data: {
      ticketCode: booking.ticketCode,
      status: booking.status,
      paymentStatus: booking.paymentStatus ?? 'unpaid',
      supportRequestedAt: booking.supportRequestedAt ?? null,
    },
  });
});

// POST /api/bookings/:ticketCode/abandon
// UNCONDITIONALLY releases any unpaid temporary hold immediately when customer leaves Step 3.
bookingsRouter.post('/:ticketCode/abandon', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const idx = db.bookings.findIndex((b) => b.ticketCode === target);

  if (idx === -1) {
    res.json({ data: { released: false, ticketCode: target } });
    return;
  }

  const booking = db.bookings[idx];
  // ONLY keep bookings that have ALREADY been verified as PAID
  if (booking.paymentStatus === 'paid' && booking.status === 'confirmed') {
    res.json({
      data: {
        released: false,
        ticketCode: target,
        reason: 'booking_already_paid',
      },
    });
    return;
  }

  db.bookings.splice(idx, 1);
  appendActivityLog(
    db,
    'booking.abandoned',
    `Khách thoát khi chưa thanh toán — đã hủy giữ chỗ & nhả cabin ${booking.cabins.join(', ')} (${target})`,
    'hệ thống',
  );
  writeDb(db);

  res.json({ data: { released: true, ticketCode: target } });
});
