import fs from 'node:fs';
import path from 'node:path';
import { ENV } from '../config/env.js';
import type { DatabaseSchema } from '../types/index.js';
import { INITIAL_DB } from './seedData.js';

function ensureStoreFile(): void {
  const dir = path.dirname(ENV.dataFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(ENV.dataFile)) {
    fs.writeFileSync(ENV.dataFile, JSON.stringify(INITIAL_DB, null, 2), 'utf-8');
  }
}

export function readDb(): DatabaseSchema {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(ENV.dataFile, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      trips: INITIAL_DB.trips,
      popularRouteGroups: INITIAL_DB.popularRouteGroups,
      news: INITIAL_DB.news,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : structuredClone(INITIAL_DB.bookings),
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
    };
  } catch {
    fs.writeFileSync(ENV.dataFile, JSON.stringify(INITIAL_DB, null, 2), 'utf-8');
    return structuredClone(INITIAL_DB);
  }
}

export function writeDb(data: DatabaseSchema): void {
  ensureStoreFile();
  fs.writeFileSync(ENV.dataFile, JSON.stringify(data, null, 2), 'utf-8');
}

export function getOccupiedCabinsForTrip(
  db: DatabaseSchema,
  tripId: string,
  travelDate: string,
): string[] {
  const trip = db.trips.find((t) => t.id === tripId);
  const occupied = new Set<string>(trip?.defaultBookedCabins ?? []);
  for (const booking of db.bookings) {
    if (
      booking.status === 'confirmed' &&
      booking.tripId === tripId &&
      booking.travelDate === travelDate
    ) {
      for (const cabin of booking.cabins) {
        occupied.add(cabin);
      }
    }
  }
  return Array.from(occupied).sort();
}
