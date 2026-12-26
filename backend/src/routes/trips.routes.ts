import { Router } from 'express';
import { getOccupiedCabinsForTrip, readDb } from '../store/jsonStore.js';
import { resolveSegmentPricing, STOP_LOCATIONS } from '../store/seedData.js';
import {
  isDeparturePastInVietnam,
  resolveStopDepartureForTrip,
} from '../utils/scheduleTime.js';

export const tripsRouter = Router();

// GET /api/settings (public system settings including onlineBookingEnabled & VietQR)
tripsRouter.get('/settings', (_req, res) => {
  const db = readDb();
  res.json({ data: db.settings });
});

// GET /api/locations
tripsRouter.get('/locations', (_req, res) => {
  res.json({ data: STOP_LOCATIONS });
});

// GET /api/routes/popular
tripsRouter.get('/routes/popular', (_req, res) => {
  const db = readDb();
  res.json({ data: db.popularRouteGroups });
});

// GET /api/trips?direction=qb-dn&origin=...&destination=...&date=YYYY-MM-DD
tripsRouter.get('/trips', (req, res) => {
  const db = readDb();
  const direction = typeof req.query.direction === 'string' ? req.query.direction.trim() : '';
  const originRaw = typeof req.query.origin === 'string' ? req.query.origin.trim() : '';
  const destRaw = typeof req.query.destination === 'string' ? req.query.destination.trim() : '';
  const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  const includeDeparted = req.query.includeDeparted === '1' || req.query.includeDeparted === 'true';

  const origin = originRaw.toLowerCase();
  const destination = destRaw.toLowerCase();
  const segment = resolveSegmentPricing(originRaw, destRaw);

  const filtered = db.trips.filter((trip) => {
    if (segment) {
      return trip.direction === segment.direction;
    }

    if (direction && direction !== 'all' && trip.direction !== direction) return false;

    const stopsText = (trip.pickupStops ?? []).map((s) => s.location).join(' ');
    const routeOrigin =
      trip.direction === 'qb-dn'
        ? `quảng bình đồng hới quảng trị hồ xá đông hà thị xã quảng trị lệ thủy quang phú nhân trạch ${trip.pickupPoint} ${stopsText}`
        : `đà nẵng huế ${trip.pickupPoint}`;
    const routeDest =
      trip.direction === 'qb-dn'
        ? `đà nẵng huế ${trip.dropoffPoint}`
        : `quảng bình đồng hới quảng trị hồ xá đông hà thị xã quảng trị lệ thủy quang phú nhân trạch ${trip.dropoffPoint}`;

    const matchOrigin = !origin || routeOrigin.toLowerCase().includes(origin);
    const matchDest = !destination || routeDest.toLowerCase().includes(destination);
    return matchOrigin && matchDest;
  });

  const enrichedAll = filtered.map((trip) => {
    const occupiedCabins = date
      ? getOccupiedCabinsForTrip(db, trip.id, date)
      : trip.defaultBookedCabins;
    const stopInfo = resolveStopDepartureForTrip(trip, originRaw, date || undefined);
    const isDeparted = Boolean(date && isDeparturePastInVietnam(date, stopInfo.time));

    return {
      ...trip,
      effectiveDepartureTime: stopInfo.time,
      effectivePickupPoint: stopInfo.pickupLabel,
      effectivePrice: segment && segment.direction === trip.direction ? segment.price : trip.price,
      effectiveRouteLabel:
        segment && segment.direction === trip.direction
          ? segment.routeLabel
          : trip.direction === 'qb-dn'
            ? 'Quảng Bình → Đà Nẵng'
            : 'Đà Nẵng → Quảng Bình',
      isDeparted,
      occupiedCabins,
      availableCount: Math.max(0, trip.totalCabins - occupiedCabins.length),
    };
  });

  // Automatically hide trips whose departure time on `date` has already passed (Vietnam UTC+7)
  const enriched =
    date && !includeDeparted ? enrichedAll.filter((trip) => !trip.isDeparted) : enrichedAll;

  res.json({ data: enriched });
});

// GET /api/trips/:id/availability?date=YYYY-MM-DD
tripsRouter.get('/trips/:id/availability', (req, res) => {
  const db = readDb();
  const trip = db.trips.find((t) => t.id === req.params.id);
  if (!trip) {
    res.status(404).json({ error: 'Không tìm thấy chuyến xe.' });
    return;
  }

  const date = typeof req.query.date === 'string' && req.query.date.trim() ? req.query.date.trim() : '';
  const occupiedCabins = date
    ? getOccupiedCabinsForTrip(db, trip.id, date)
    : [...trip.defaultBookedCabins];

  res.json({
    data: {
      tripId: trip.id,
      travelDate: date,
      totalCabins: trip.totalCabins,
      occupiedCabins,
      availableCount: Math.max(0, trip.totalCabins - occupiedCabins.length),
    },
  });
});
