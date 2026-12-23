import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getTodayIso, SCHEDULE_TRIPS, SEEDED_TICKETS } from '../data/busData';
import { api, ApiError } from '../services/api';
import type { BookingTicket, ScheduleTrip } from '../types';

const STORAGE_KEY = 'haiha_limousine_tickets_v1';

interface BookingDraft {
  trip: ScheduleTrip;
  travelDate: string;
}

interface BookingContextValue {
  trips: ScheduleTrip[];
  tickets: BookingTicket[];
  isBackendOnline: boolean;
  bookingDraft: BookingDraft | null;
  openBooking: (trip: ScheduleTrip, travelDate?: string) => void;
  closeBooking: () => void;
  getOccupiedCabins: (tripId: string, travelDate: string) => Set<string>;
  fetchTripOccupiedCabins: (tripId: string, travelDate: string) => Promise<Set<string>>;
  createBooking: (input: {
    trip: ScheduleTrip;
    travelDate: string;
    cabins: string[];
    passengerName: string;
    passengerPhone: string;
    passengerNote?: string;
  }) => Promise<BookingTicket>;
  cancelTicket: (ticketCode: string) => Promise<void>;
  findTickets: (query: string) => BookingTicket[];
  lookupTickets: (params: { phone?: string; code?: string }) => Promise<BookingTicket[]>;
  refreshBookings: () => Promise<void>;
}

const BookingContext = createContext<BookingContextValue | null>(null);

function loadFallbackTickets(): BookingTicket[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEEDED_TICKETS;
    const parsed = JSON.parse(raw) as BookingTicket[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEEDED_TICKETS;
  } catch {
    return SEEDED_TICKETS;
  }
}

function generateLocalTicketCode(existing: BookingTicket[]): string {
  const existingSet = new Set(existing.map((t) => t.ticketCode));
  for (let i = 0; i < 20; i++) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const code = `HH${num}`;
    if (!existingSet.has(code)) return code;
  }
  return `HH${Date.now().toString().slice(-6)}`;
}

export function BookingProvider({ children }: { children: ReactNode }) {
  const [trips, setTrips] = useState<ScheduleTrip[]>(SCHEDULE_TRIPS);
  const [tickets, setTickets] = useState<BookingTicket[]>(() => loadFallbackTickets());
  const [isBackendOnline, setIsBackendOnline] = useState<boolean>(false);
  const [bookingDraft, setBookingDraft] = useState<BookingDraft | null>(null);

  const refreshBookings = useCallback(async () => {
    try {
      const remoteBookings = await api.getBookings();
      setTickets(remoteBookings);
      setIsBackendOnline(true);
    } catch {
      setIsBackendOnline(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [remoteTrips, remoteBookings] = await Promise.all([
          api.getTrips(),
          api.getBookings(),
        ]);
        if (!active) return;
        setTrips(remoteTrips);
        setTickets(remoteBookings);
        setIsBackendOnline(true);
      } catch {
        if (!active) return;
        setIsBackendOnline(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
    } catch {
      // Ignore storage quota errors
    }
  }, [tickets]);

  const openBooking = (trip: ScheduleTrip, travelDate?: string) => {
    setBookingDraft({
      trip,
      travelDate: travelDate && travelDate.trim() ? travelDate : getTodayIso(),
    });
  };

  const closeBooking = () => {
    setBookingDraft(null);
  };

  const getOccupiedCabins = useCallback(
    (tripId: string, travelDate: string): Set<string> => {
      const trip = trips.find((t) => t.id === tripId);
      const occupied = new Set<string>(trip?.defaultBookedCabins ?? []);
      for (const ticket of tickets) {
        if (
          ticket.status === 'confirmed' &&
          ticket.tripId === tripId &&
          ticket.travelDate === travelDate
        ) {
          for (const cabin of ticket.cabins) {
            occupied.add(cabin);
          }
        }
      }
      return occupied;
    },
    [trips, tickets],
  );

  const fetchTripOccupiedCabins = useCallback(
    async (tripId: string, travelDate: string): Promise<Set<string>> => {
      try {
        const data = await api.getTripAvailability(tripId, travelDate);
        setIsBackendOnline(true);
        return new Set(data.occupiedCabins);
      } catch {
        return getOccupiedCabins(tripId, travelDate);
      }
    },
    [getOccupiedCabins],
  );

  const createBooking: BookingContextValue['createBooking'] = async ({
    trip,
    travelDate,
    cabins,
    passengerName,
    passengerPhone,
    passengerNote,
  }) => {
    try {
      const created = await api.createBooking({
        tripId: trip.id,
        travelDate,
        cabins,
        passengerName,
        passengerPhone,
        passengerNote,
      });
      setTickets((prev) => [created, ...prev]);
      setIsBackendOnline(true);
      return created;
    } catch (err) {
      // Surface real validation/conflict errors from backend directly to UI
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      // Graceful offline fallback when BE server is not running
      setIsBackendOnline(false);
      const fallbackTicket: BookingTicket = {
        ticketCode: generateLocalTicketCode(tickets),
        tripId: trip.id,
        direction: trip.direction,
        routeLabel: trip.direction === 'qb-dn' ? 'Quảng Bình → Đà Nẵng' : 'Đà Nẵng → Quảng Bình',
        travelDate,
        departureTime: trip.departureTime,
        pickupPoint: trip.pickupPoint,
        dropoffPoint: trip.dropoffPoint,
        vehicle: trip.vehicle,
        cabins: [...cabins].sort(),
        totalPrice: cabins.length * trip.price,
        passengerName: passengerName.trim(),
        passengerPhone: passengerPhone.replace(/\s+/g, '').trim(),
        passengerNote: passengerNote?.trim() || undefined,
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      };
      setTickets((prev) => [fallbackTicket, ...prev]);
      return fallbackTicket;
    }
  };

  const cancelTicket = async (ticketCode: string) => {
    try {
      const updated = await api.cancelBooking(ticketCode);
      setTickets((prev) => prev.map((t) => (t.ticketCode === ticketCode ? updated : t)));
      setIsBackendOnline(true);
    } catch {
      setTickets((prev) =>
        prev.map((t) => (t.ticketCode === ticketCode ? { ...t, status: 'cancelled' } : t)),
      );
    }
  };

  const findTickets = useCallback(
    (query: string): BookingTicket[] => {
      const normalized = query.trim().toLowerCase().replace(/[\s.-]/g, '');
      if (!normalized) return [];
      return tickets.filter((ticket) => {
        const code = ticket.ticketCode.toLowerCase();
        const phone = ticket.passengerPhone.replace(/[\s.-]/g, '');
        return code === normalized || code.includes(normalized) || phone.includes(normalized);
      });
    },
    [tickets],
  );

  const lookupTickets = useCallback(
    async ({ phone, code }: { phone?: string; code?: string }): Promise<BookingTicket[]> => {
      const cleanPhone = phone?.trim() || '';
      const cleanCode = code?.trim() || '';
      if (!cleanPhone && !cleanCode) return [];

      try {
        const remote = await api.getBookings({ phone: cleanPhone, code: cleanCode });
        setIsBackendOnline(true);
        return remote;
      } catch {
        const byCode = cleanCode ? findTickets(cleanCode) : [];
        const byPhone = cleanPhone ? findTickets(cleanPhone) : [];
        if (cleanCode && cleanPhone) {
          const codeSet = new Set(byCode.map((t) => t.ticketCode));
          const both = byPhone.filter((t) => codeSet.has(t.ticketCode));
          return both.length > 0
            ? both
            : [...byCode, ...byPhone.filter((t) => !codeSet.has(t.ticketCode))];
        }
        return cleanCode ? byCode : byPhone;
      }
    },
    [findTickets],
  );

  return (
    <BookingContext.Provider
      value={{
        trips,
        tickets,
        isBackendOnline,
        bookingDraft,
        openBooking,
        closeBooking,
        getOccupiedCabins,
        fetchTripOccupiedCabins,
        createBooking,
        cancelTicket,
        findTickets,
        lookupTickets,
        refreshBookings,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}

export function useBooking(): BookingContextValue {
  const ctx = useContext(BookingContext);
  if (!ctx) {
    throw new Error('useBooking must be used within BookingProvider');
  }
  return ctx;
}
