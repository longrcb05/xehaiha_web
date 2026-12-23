import type { BookingTicket, NewsArticle, ScheduleTrip } from '../types';
import type { PopularRouteGroup } from '../data/busData';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '';

interface ApiResponse<T> {
  data: T;
  error?: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await res.json().catch(() => ({}))) as Partial<ApiResponse<T>> & {
    error?: string;
  };

  if (!res.ok) {
    throw new ApiError(payload.error || `Yêu cầu thất bại (HTTP ${res.status})`, res.status);
  }

  return payload.data as T;
}

export interface EnrichedTrip extends ScheduleTrip {
  occupiedCabins: string[];
  availableCount: number;
}

export interface TripAvailability {
  tripId: string;
  travelDate: string;
  totalCabins: number;
  occupiedCabins: string[];
  availableCount: number;
}

export interface CreateBookingPayload {
  tripId: string;
  travelDate: string;
  cabins: string[];
  passengerName: string;
  passengerPhone: string;
  passengerNote?: string;
}

export interface CreateContactPayload {
  branch: string;
  name: string;
  email?: string;
  phone: string;
  subject?: string;
  message: string;
}

export const api = {
  getTrips: (params?: { direction?: string; origin?: string; destination?: string; date?: string }) => {
    const qs = new URLSearchParams();
    if (params?.direction) qs.set('direction', params.direction);
    if (params?.origin) qs.set('origin', params.origin);
    if (params?.destination) qs.set('destination', params.destination);
    if (params?.date) qs.set('date', params.date);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<EnrichedTrip[]>(`/api/trips${suffix}`);
  },

  getTripAvailability: (tripId: string, date: string) =>
    request<TripAvailability>(
      `/api/trips/${encodeURIComponent(tripId)}/availability?date=${encodeURIComponent(date)}`,
    ),

  getPopularRoutes: () => request<PopularRouteGroup[]>('/api/routes/popular'),

  getNews: () => request<NewsArticle[]>('/api/news'),

  getBookings: (params?: { q?: string; phone?: string; code?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.phone) qs.set('phone', params.phone);
    if (params?.code) qs.set('code', params.code);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<BookingTicket[]>(`/api/bookings${suffix}`);
  },

  createBooking: (payload: CreateBookingPayload) =>
    request<BookingTicket>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelBooking: (ticketCode: string) =>
    request<BookingTicket>(`/api/bookings/${encodeURIComponent(ticketCode)}/cancel`, {
      method: 'PATCH',
    }),

  submitContact: (payload: CreateContactPayload) =>
    request<{ id: string }>('/api/contacts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
