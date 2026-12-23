import { Router } from 'express';
import { getOccupiedCabinsForTrip, readDb } from '../store/jsonStore.js';
import { STOP_LOCATIONS } from '../store/seedData.js';

export const tripsRouter = Router();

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
  const direction = typeof req.query.direction === 'string' ? req.query.direction : '';
  const origin = typeof req.query.origin === 'string' ? req.query.origin.trim().toLowerCase() : '';
  const destination =
    typeof req.query.destination === 'string' ? req.query.destination.trim().toLowerCase() : '';
  const date = typeof req.query.date === 'string' ? req.query.date : '';

  const filtered = db.trips.filter((trip) => {
    if (direction && direction !== 'all' && trip.direction !== direction) return false;
    const routeOrigin =
      trip.direction === 'qb-dn'
        ? `quảng bình đồng hới ${trip.pickupPoint}`
        : `đà nẵng ${trip.pickupPoint}`;
    const routeDest =
      trip.direction === 'qb-dn'
        ? `đà nẵng ${trip.dropoffPoint}`
        : `quảng bình đồng hới ${trip.dropoffPoint}`;

    const matchOrigin = !origin || routeOrigin.toLowerCase().includes(origin);
    const matchDest = !destination || routeDest.toLowerCase().includes(destination);
    return matchOrigin && matchDest;
  });

  const enriched = filtered.map((trip) => {
    const occupiedCabins = date
      ? getOccupiedCabinsForTrip(db, trip.id, date)
      : trip.defaultBookedCabins;
    return {
      ...trip,
      occupiedCabins,
      availableCount: Math.max(0, trip.totalCabins - occupiedCabins.length),
    };
  });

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

  const date = typeof req.query.date === 'string' && req.query.date.trim() ? req.query.date : '';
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
