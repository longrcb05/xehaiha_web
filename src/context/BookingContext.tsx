import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getTodayIso, SCHEDULE_TRIPS, SEEDED_TICKETS } from '../data/busData';
import type { BookingTicket, ScheduleTrip } from '../types';

const STORAGE_KEY = 'haiha_limousine_tickets_v1';

interface BookingDraft {
  trip: ScheduleTrip;
  travelDate: string;
}

interface BookingContextValue {
  tickets: BookingTicket[];
  bookingDraft: BookingDraft | null;
  openBooking: (trip: ScheduleTrip, travelDate?: string) => void;
  closeBooking: () => void;
  getOccupiedCabins: (tripId: string, travelDate: string) => Set<string>;
  createBooking: (input: {
    trip: ScheduleTrip;
    travelDate: string;
    cabins: string[];
    passengerName: string;
    passengerPhone: string;
    passengerNote?: string;
  }) => BookingTicket;
  cancelTicket: (ticketCode: string) => void;
  findTickets: (query: string) => BookingTicket[];
}

const BookingContext = createContext<BookingContextValue | null>(null);

function loadInitialTickets(): BookingTicket[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEEDED_TICKETS;
    const parsed = JSON.parse(raw) as BookingTicket[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SEEDED_TICKETS;
  } catch {
    return SEEDED_TICKETS;
  }
}

function generateTicketCode(existing: BookingTicket[]): string {
  const existingSet = new Set(existing.map((t) => t.ticketCode));
  for (let i = 0; i < 20; i++) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const code = `HH${num}`;
    if (!existingSet.has(code)) return code;
  }
  return `HH${Date.now().toString().slice(-6)}`;
}

export function BookingProvider({ children }: { children: ReactNode }) {
  const [tickets, setTickets] = useState<BookingTicket[]>(() => loadInitialTickets());
  const [bookingDraft, setBookingDraft] = useState<BookingDraft | null>(null);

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

  const getOccupiedCabins = (tripId: string, travelDate: string): Set<string> => {
    const trip = SCHEDULE_TRIPS.find((t) => t.id === tripId);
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
  };

  const createBooking: BookingContextValue['createBooking'] = ({
    trip,
    travelDate,
    cabins,
    passengerName,
    passengerPhone,
    passengerNote,
  }) => {
    const newTicket: BookingTicket = {
      ticketCode: generateTicketCode(tickets),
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
    setTickets((prev) => [newTicket, ...prev]);
    return newTicket;
  };

  const cancelTicket = (ticketCode: string) => {
    setTickets((prev) =>
      prev.map((t) => (t.ticketCode === ticketCode ? { ...t, status: 'cancelled' } : t)),
    );
  };

  const findTickets = (query: string): BookingTicket[] => {
    const normalized = query.trim().toLowerCase().replace(/[\s.-]/g, '');
    if (!normalized) return [];
    return tickets.filter((ticket) => {
      const code = ticket.ticketCode.toLowerCase();
      const phone = ticket.passengerPhone.replace(/[\s.-]/g, '');
      return code === normalized || code.includes(normalized) || phone.includes(normalized);
    });
  };

  return (
    <BookingContext.Provider
      value={{
        tickets,
        bookingDraft,
        openBooking,
        closeBooking,
        getOccupiedCabins,
        createBooking,
        cancelTicket,
        findTickets,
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
