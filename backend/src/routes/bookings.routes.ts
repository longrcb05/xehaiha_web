import { Router } from 'express';
import { getOccupiedCabinsForTrip, readDb, writeDb } from '../store/jsonStore.js';
import { VALID_CABIN_CODES } from '../store/seedData.js';
import type { BookingTicket } from '../types/index.js';

export const bookingsRouter = Router();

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
bookingsRouter.get('/', (req, res) => {
  const db = readDb();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase().replace(/[\s.-]/g, '') : '';
  const phone = typeof req.query.phone === 'string' ? req.query.phone.trim().replace(/[\s.-]/g, '') : '';
  const code = typeof req.query.code === 'string' ? req.query.code.trim().toLowerCase() : '';

  let results = db.bookings;

  if (q) {
    results = results.filter((b) => {
      const bCode = b.ticketCode.toLowerCase();
      const bPhone = b.passengerPhone.replace(/[\s.-]/g, '');
      return bCode === q || bCode.includes(q) || bPhone.includes(q);
    });
  } else if (phone || code) {
    results = results.filter((b) => {
      const matchCode = !code || b.ticketCode.toLowerCase().includes(code);
      const matchPhone = !phone || b.passengerPhone.replace(/[\s.-]/g, '').includes(phone);
      return matchCode && matchPhone;
    });
  }

  res.json({ data: results });
});

// GET /api/bookings/:ticketCode
bookingsRouter.get('/:ticketCode', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const booking = db.bookings.find((b) => b.ticketCode === target);
  if (!booking) {
    res.status(404).json({ error: `Không tìm thấy mã vé ${target}.` });
    return;
  }
  res.json({ data: booking });
});

// POST /api/bookings
bookingsRouter.post('/', (req, res) => {
  const body = req.body as {
    tripId?: string;
    travelDate?: string;
    cabins?: unknown;
    passengerName?: string;
    passengerPhone?: string;
    passengerNote?: string;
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
    res.status(400).json({ error: 'Vui lòng nhập họ và tên hành khách (tối thiểu 2 ký tự).' });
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
  const trip = db.trips.find((t) => t.id === tripId);
  if (!trip) {
    res.status(404).json({ error: 'Không tìm thấy chuyến xe tương ứng.' });
    return;
  }

  const occupied = new Set(getOccupiedCabinsForTrip(db, tripId, travelDate));
  const conflicts = uniqueCabins.filter((c) => occupied.has(c));
  if (conflicts.length > 0) {
    res.status(409).json({
      error: `Cabin ${conflicts.join(', ')} đã có hành khách đặt trước. Vui lòng chọn cabin khác.`,
      conflicts,
    });
    return;
  }

  const newTicket: BookingTicket = {
    ticketCode: generateTicketCode(db.bookings),
    tripId: trip.id,
    direction: trip.direction,
    routeLabel: trip.direction === 'qb-dn' ? 'Quảng Bình → Đà Nẵng' : 'Đà Nẵng → Quảng Bình',
    travelDate,
    departureTime: trip.departureTime,
    pickupPoint: trip.pickupPoint,
    dropoffPoint: trip.dropoffPoint,
    vehicle: trip.vehicle,
    cabins: uniqueCabins,
    totalPrice: uniqueCabins.length * trip.price,
    passengerName,
    passengerPhone,
    passengerNote: passengerNote || undefined,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };

  db.bookings.unshift(newTicket);
  writeDb(db);

  res.status(201).json({ data: newTicket });
});

// PATCH /api/bookings/:ticketCode/cancel
bookingsRouter.patch('/:ticketCode/cancel', (req, res) => {
  const db = readDb();
  const target = req.params.ticketCode.trim().toUpperCase();
  const booking = db.bookings.find((b) => b.ticketCode === target);

  if (!booking) {
    res.status(404).json({ error: `Không tìm thấy mã vé ${target}.` });
    return;
  }

  if (booking.status === 'cancelled') {
    res.json({ data: booking });
    return;
  }

  booking.status = 'cancelled';
  writeDb(db);

  res.json({ data: booking });
});
