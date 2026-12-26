import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { COMPANY_INFO, getTodayIso, SCHEDULE_TRIPS, SEEDED_TICKETS } from '../data/busData';
import { api, ApiError } from '../services/api';
import type { BookingTicket, ScheduleTrip, SystemSettings } from '../types';

const STORAGE_KEY = 'haiha_limousine_tickets_v1';
const SETTINGS_STORAGE_KEY = 'haiha_system_settings_v1';

export const DEFAULT_CLIENT_SETTINGS: SystemSettings = {
  onlineBookingEnabled: true,
  onlineBookingNotice:
    'Hệ thống tạm ngưng đặt vé online trên website. Quý khách vui lòng gọi Tổng đài đặt vé 0905.619.619 để giữ chỗ nhanh nhất (Zalo chỉ tiếp nhận phản ánh & CSKH).',
  shuttleAreaNote: 'Miễn phí xe trung chuyển đón trả tận nơi trong nội thành TP. Đồng Hới',
  ticketLookupUrl: COMPANY_INFO.ticketLookupUrl,
  vietQrBankId: 'MB',
  vietQrAccountNo: '0777887777',
  vietQrAccountName: 'NGUYEN NHAT HAI',
  vietQrTemplate: 'compact2',
  updatedAt: '2026-12-24T00:00:00.000Z',
};

function loadFallbackSettings(): SystemSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_CLIENT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SystemSettings>;
    return { ...DEFAULT_CLIENT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_CLIENT_SETTINGS;
  }
}

interface BookingSegment {
  origin: string;
  destination: string;
  price?: number;
  routeLabel?: string;
  departureTime?: string;
}

interface BookingDraft {
  trip: ScheduleTrip;
  travelDate: string;
  segment?: BookingSegment;
}

interface BookingContextValue {
  trips: ScheduleTrip[];
  tickets: BookingTicket[];
  settings: SystemSettings;
  availabilityVersion: number;
  isBackendOnline: boolean;
  bookingDraft: BookingDraft | null;
  openBooking: (trip: ScheduleTrip, travelDate?: string, segment?: BookingSegment) => void;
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
    origin?: string;
    destination?: string;
    routeLabel?: string;
    unitPrice?: number;
  }) => Promise<BookingTicket>;
  cancelTicket: (ticketCode: string) => Promise<void>;
  requestPaymentSupport: (ticketCode: string) => Promise<void>;
  abandonUnpaidBooking: (ticketCode: string) => Promise<void>;
  bumpAvailabilityVersion: () => void;
  findTickets: (query: string) => BookingTicket[];
  lookupTickets: (params: { phone?: string; code?: string }) => Promise<BookingTicket[]>;
  refreshBookings: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  applySettingsLocally: (next: SystemSettings) => void;
}

const BookingContext = createContext<BookingContextValue | null>(null);

function loadFallbackTickets(): BookingTicket[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEEDED_TICKETS;
    const parsed = JSON.parse(raw) as BookingTicket[];
    if (!Array.isArray(parsed) || parsed.length === 0) return SEEDED_TICKETS;
    // Purge any stale unpaid holds from old localStorage sessions on startup
    const clean = parsed.filter((t) => {
      if (t.status === 'pending_payment' || t.status === 'expired') return false;
      if (t.paymentStatus === 'unpaid') return false;
      return true;
    });
    return clean.length > 0 ? clean : SEEDED_TICKETS;
  } catch {
    return SEEDED_TICKETS;
  }
}

export function BookingProvider({ children }: { children: ReactNode }) {
  const [trips, setTrips] = useState<ScheduleTrip[]>(SCHEDULE_TRIPS);
  const [tickets, setTickets] = useState<BookingTicket[]>(() => loadFallbackTickets());
  const [settings, setSettings] = useState<SystemSettings>(() => loadFallbackSettings());
  const [availabilityVersion, setAvailabilityVersion] = useState<number>(0);
  const [isBackendOnline, setIsBackendOnline] = useState<boolean>(false);
  const [bookingDraft, setBookingDraft] = useState<BookingDraft | null>(null);

  const bumpAvailabilityVersion = useCallback(() => {
    setAvailabilityVersion((v) => v + 1);
  }, []);

  const applySettingsLocally = useCallback((next: SystemSettings) => {
    const serializedNext = JSON.stringify(next);
    setSettings((prev) => (JSON.stringify(prev) === serializedNext ? prev : next));
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, serializedNext);
    } catch {
      // ignore
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const remoteSettings = await api.getSettings();
      if (remoteSettings) {
        applySettingsLocally(remoteSettings);
        setIsBackendOnline(true);
      }
    } catch {
      // Keep local fallback
    }
  }, [applySettingsLocally]);

  const refreshBookings = useCallback(async () => {
    try {
      const [remoteTrips, remoteBookings] = await Promise.all([
        api.getTrips(),
        api.getBookings(),
      ]);
      setTrips(remoteTrips);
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
        const [remoteTrips, remoteBookings, remoteSettings] = await Promise.all([
          api.getTrips(),
          api.getBookings(),
          api.getSettings().catch(() => null),
        ]);
        if (!active) return;
        setTrips(remoteTrips);
        setTickets(remoteBookings);
        if (remoteSettings) applySettingsLocally(remoteSettings);
        setIsBackendOnline(true);
      } catch {
        if (!active) return;
        setIsBackendOnline(false);
      }
    })();

    const onStorage = (e: StorageEvent) => {
      if (e.key === SETTINGS_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as SystemSettings;
          setSettings(parsed);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.removeEventListener('storage', onStorage);
    };
  }, [applySettingsLocally]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
    } catch {
      // Ignore storage quota errors
    }
  }, [tickets]);

  const openBooking = (trip: ScheduleTrip, travelDate?: string, segment?: BookingSegment) => {
    setBookingDraft({
      trip,
      travelDate: travelDate && travelDate.trim() ? travelDate : getTodayIso(),
      segment,
    });
  };

  const closeBooking = () => {
    setBookingDraft(null);
    bumpAvailabilityVersion();
  };

  const getOccupiedCabins = useCallback(
    (tripId: string, travelDate: string): Set<string> => {
      const now = Date.now();
      const trip = trips.find((t) => t.id === tripId);
      const occupied = new Set<string>(trip?.defaultBookedCabins ?? []);
      for (const ticket of tickets) {
        if (ticket.tripId !== tripId || ticket.travelDate !== travelDate) continue;
        const isSettled = ticket.status === 'confirmed' && ticket.paymentStatus !== 'unpaid';
        const isActiveHold =
          ticket.status === 'pending_payment' &&
          Boolean(ticket.holdExpiresAt) &&
          Date.parse(ticket.holdExpiresAt!) > now;
        if (isSettled || isActiveHold) {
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
    origin,
    destination,
  }) => {
    try {
      const created = await api.createBooking({
        tripId: trip.id,
        travelDate,
        cabins,
        passengerName,
        passengerPhone,
        passengerNote,
        origin,
        destination,
      });
      setTickets((prev) => [created, ...prev]);
      setIsBackendOnline(true);
      bumpAvailabilityVersion();
      return created;
    } catch (err) {
      // Surface validation, seat conflict, or server unavailability strictly —
      // NEVER create fake offline unpaid tickets in localStorage!
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      setIsBackendOnline(false);
      throw new Error(
        'Không thể kết nối máy chủ đặt vé để giữ chỗ. Vui lòng thử lại hoặc gọi Tổng đài đặt vé 0905.619.619.',
      );
    }
  };

  const cancelTicket = async (ticketCode: string) => {
    try {
      const updated = await api.cancelBooking(ticketCode);
      setTickets((prev) => prev.map((t) => (t.ticketCode === ticketCode ? updated : t)));
      setIsBackendOnline(true);
      bumpAvailabilityVersion();
    } catch {
      setTickets((prev) =>
        prev.map((t) => (t.ticketCode === ticketCode ? { ...t, status: 'cancelled' } : t)),
      );
      bumpAvailabilityVersion();
    }
  };

  const requestPaymentSupport = async (ticketCode: string): Promise<void> => {
    try {
      await api.requestPaymentSupport(ticketCode);
      setIsBackendOnline(true);
    } catch {
      // Non-blocking support alert; never extends hold or marks paid
    }
  };

  const abandonUnpaidBooking = useCallback(
    async (ticketCode: string) => {
      // Unconditionally remove any unpaid hold locally right away so seat map frees up immediately
      setTickets((prev) =>
        prev.filter((t) => !(t.ticketCode === ticketCode && t.paymentStatus !== 'paid')),
      );
      try {
        await api.abandonUnpaidBooking(ticketCode);
        setIsBackendOnline(true);
      } catch {
        // Ignore network errors if offline
      } finally {
        bumpAvailabilityVersion();
      }
    },
    [bumpAvailabilityVersion],
  );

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
        settings,
        availabilityVersion,
        isBackendOnline,
        bookingDraft,
        openBooking,
        closeBooking,
        getOccupiedCabins,
        fetchTripOccupiedCabins,
        createBooking,
        cancelTicket,
        requestPaymentSupport,
        abandonUnpaidBooking,
        bumpAvailabilityVersion,
        findTickets,
        lookupTickets,
        refreshBookings,
        refreshSettings,
        applySettingsLocally,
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
