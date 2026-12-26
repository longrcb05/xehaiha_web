import type {
  AdminOverviewData,
  AdminSecurityPolicy,
  BookingTicket,
  ContactMessage,
  NewsArticle,
  ScheduleTrip,
  SystemSettings,
} from '../types';
import type { PopularRouteGroup } from '../data/busData';
import {
  decryptAdminPayload,
  encryptAdminBody,
  ensureAdminCryptoChannel,
  isEncryptedEnvelope,
  resetAdminCryptoChannel,
} from '../utils/adminCrypto';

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request<T>(path: string, init?: RequestInit, retryCount = 0): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    if (method === 'GET' && retryCount < 1) {
      await delay(250);
      return request<T>(path, init, retryCount + 1);
    }
    throw err;
  }

  if (method === 'GET' && (res.status === 502 || res.status === 503 || res.status === 504) && retryCount < 1) {
    await delay(250);
    return request<T>(path, init, retryCount + 1);
  }

  const payload = (await res.json().catch(() => ({}))) as Partial<ApiResponse<T>> & {
    error?: string;
  };

  if (!res.ok) {
    throw new ApiError(payload.error || `Yêu cầu thất bại (HTTP ${res.status})`, res.status);
  }

  return payload.data as T;
}

/**
 * End-to-End AES-256-GCM encrypted request wrapper for ALL `/api/admin/*` endpoints.
 * Encrypts outgoing JSON bodies and decrypts incoming JSON responses using an ephemeral
 * non-extractable ECDH P-256 session key so DevTools F12 Network tab sees only ciphertext.
 * Includes automatic single-retry on transient socket drops, proxy 502/503/504, or key rotation.
 */
async function adminEncryptedRequest<T>(
  path: string,
  options?: {
    method?: string;
    token?: string;
    body?: unknown;
  },
  isRetry = false,
): Promise<T> {
  const channel = await ensureAdminCryptoChannel(API_BASE, isRetry);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (channel) {
    headers['X-Admin-Channel'] = channel.channelId;
  }

  let rawBody: string | undefined;
  if (options?.body !== undefined) {
    if (channel) {
      const envelope = await encryptAdminBody(channel.aesKey, options.body);
      rawBody = JSON.stringify(envelope);
    } else {
      rawBody = JSON.stringify(options.body);
    }
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: options?.method ?? 'GET',
      headers,
      body: rawBody,
    });
  } catch (err) {
    if (!isRetry) {
      resetAdminCryptoChannel();
      await delay(300);
      return adminEncryptedRequest<T>(path, options, true);
    }
    throw err;
  }

  // Transparently re-establish ephemeral channel on 428 or transient gateway 502/503/504
  if (
    (res.status === 428 || res.status === 502 || res.status === 503 || res.status === 504) &&
    !isRetry
  ) {
    resetAdminCryptoChannel();
    await delay(250);
    return adminEncryptedRequest<T>(path, options, true);
  }

  const rawJson = (await res.json().catch(() => ({}))) as unknown;
  let payload: Partial<ApiResponse<T>> & { error?: string };

  if (channel && isEncryptedEnvelope(rawJson)) {
    try {
      payload = await decryptAdminPayload<Partial<ApiResponse<T>> & { error?: string }>(
        channel.aesKey,
        rawJson,
      );
    } catch (err) {
      if (!isRetry) {
        resetAdminCryptoChannel();
        await delay(200);
        return adminEncryptedRequest<T>(path, options, true);
      }
      throw err;
    }
  } else {
    payload = (rawJson ?? {}) as Partial<ApiResponse<T>> & { error?: string };
  }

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
  origin?: string;
  destination?: string;
}

export interface CreateContactPayload {
  branch: string;
  name: string;
  email?: string;
  phone: string;
  subject?: string;
  message: string;
}

export interface AdminLoginResponse {
  token: string;
  admin: {
    username: string;
    displayName: string;
    role: string;
  };
}

export const api = {
  getSettings: () => request<SystemSettings>('/api/settings'),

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

  requestPaymentSupport: (ticketCode: string) =>
    request<{
      ticketCode: string;
      status: 'pending_payment' | 'confirmed' | 'cancelled' | 'expired';
      paymentStatus: 'unpaid' | 'pending_verification' | 'paid';
      supportRequestedAt: string | null;
    }>(`/api/bookings/${encodeURIComponent(ticketCode)}/support-request`, {
      method: 'POST',
    }),

  abandonUnpaidBooking: (ticketCode: string) =>
    request<{ released: boolean; ticketCode: string }>(
      `/api/bookings/${encodeURIComponent(ticketCode)}/abandon`,
      {
        method: 'POST',
        keepalive: true,
      },
    ),

  abandonUnpaidBookingBeacon: (ticketCode: string) => {
    const url = `${API_BASE}/api/bookings/${encodeURIComponent(ticketCode)}/abandon`;
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(url, new Blob(['{}'], { type: 'application/json' }));
    }
  },

  getBookingPaymentStatus: (ticketCode: string) =>
    request<{
      ticketCode: string;
      status: 'pending_payment' | 'confirmed' | 'cancelled' | 'expired';
      paymentStatus: 'unpaid' | 'pending_verification' | 'paid';
      holdExpiresAt: string | null;
      paidAt: string | null;
      transactionRef: string | null;
    }>(`/api/bookings/${encodeURIComponent(ticketCode)}/payment-status`),

  submitContact: (payload: CreateContactPayload) =>
    request<{ id: string }>('/api/contacts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin Management Endpoints (2-Layer Gate + End-to-End AES-256-GCM Encrypted Transport)
  adminRotateCryptoChannel: () => ensureAdminCryptoChannel(API_BASE, true),

  adminVerifyGate: (securityCode: string) =>
    adminEncryptedRequest<{ gateToken: string; expiresInSeconds: number }>('/api/admin/verify-gate', {
      method: 'POST',
      body: { securityCode },
    }),

  adminLogin: (username: string, password: string, gateToken: string) =>
    adminEncryptedRequest<AdminLoginResponse>('/api/admin/login', {
      method: 'POST',
      body: { username, password, gateToken },
    }),

  adminGetOverview: (token: string, date: string) =>
    adminEncryptedRequest<AdminOverviewData>(
      `/api/admin/overview?date=${encodeURIComponent(date)}`,
      { token },
    ),

  adminCreateBooking: (token: string, payload: CreateBookingPayload) =>
    adminEncryptedRequest<BookingTicket>('/api/admin/bookings', {
      method: 'POST',
      token,
      body: payload,
    }),

  adminUpdateBookingStatus: (token: string, ticketCode: string, status: 'confirmed' | 'cancelled') =>
    adminEncryptedRequest<BookingTicket>(
      `/api/admin/bookings/${encodeURIComponent(ticketCode)}/status`,
      {
        method: 'PATCH',
        token,
        body: { status },
      },
    ),

  adminUpdateBookingPayment: (
    token: string,
    ticketCode: string,
    paymentStatus: 'unpaid' | 'pending_verification' | 'paid',
  ) =>
    adminEncryptedRequest<BookingTicket>(
      `/api/admin/bookings/${encodeURIComponent(ticketCode)}/payment`,
      {
        method: 'PATCH',
        token,
        body: { paymentStatus },
      },
    ),

  adminDeleteBooking: (token: string, ticketCode: string) =>
    adminEncryptedRequest<{ deleted: string }>(
      `/api/admin/bookings/${encodeURIComponent(ticketCode)}`,
      {
        method: 'DELETE',
        token,
      },
    ),

  adminUpdateTrip: (
    token: string,
    tripId: string,
    payload: Partial<
      Pick<
        ScheduleTrip,
        'price' | 'departureTime' | 'arrivalEstimate' | 'pickupPoint' | 'dropoffPoint' | 'vehicle'
      >
    >,
  ) =>
    adminEncryptedRequest<ScheduleTrip>(`/api/admin/trips/${encodeURIComponent(tripId)}`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  adminToggleSeat: (token: string, tripId: string, travelDate: string, cabin: string) =>
    adminEncryptedRequest<{
      tripId: string;
      travelDate: string;
      cabin: string;
      action: 'locked' | 'unlocked';
      adminLockedCabins: string[];
      occupiedCabins: string[];
    }>(`/api/admin/trips/${encodeURIComponent(tripId)}/toggle-seat`, {
      method: 'POST',
      token,
      body: { travelDate, cabin },
    }),

  adminUpdateContactStatus: (token: string, id: string, status: 'new' | 'resolved') =>
    adminEncryptedRequest<ContactMessage>(`/api/admin/contacts/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      token,
      body: { status },
    }),

  adminDeleteContact: (token: string, id: string) =>
    adminEncryptedRequest<{ deleted: string }>(`/api/admin/contacts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),

  adminCreateNews: (
    token: string,
    payload: { title: string; category: string; image: string; excerpt: string; content: string },
  ) =>
    adminEncryptedRequest<NewsArticle>('/api/admin/news', {
      method: 'POST',
      token,
      body: payload,
    }),

  adminDeleteNews: (token: string, id: string) =>
    adminEncryptedRequest<{ deleted: string }>(`/api/admin/news/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),

  adminUpdateSettings: (
    token: string,
    payload: Partial<
      Pick<
        SystemSettings,
        | 'onlineBookingEnabled'
        | 'onlineBookingNotice'
        | 'shuttleAreaNote'
        | 'ticketLookupUrl'
        | 'vietQrBankId'
        | 'vietQrAccountNo'
        | 'vietQrAccountName'
        | 'vietQrTemplate'
      >
    >,
  ) =>
    adminEncryptedRequest<SystemSettings>('/api/admin/settings', {
      method: 'PATCH',
      token,
      body: payload,
    }),

  // Admin Security Center Endpoints
  adminGetSecurity: (token: string) =>
    adminEncryptedRequest<AdminSecurityPolicy>('/api/admin/security', { token }),

  adminUpdateSecurityCode: (token: string, currentSecret: string, newSecurityCode: string) =>
    adminEncryptedRequest<AdminSecurityPolicy>('/api/admin/security/code', {
      method: 'PATCH',
      token,
      body: { currentSecret, newSecurityCode },
    }),

  adminUpdatePassword: (token: string, currentPassword: string, newPassword: string) =>
    adminEncryptedRequest<AdminSecurityPolicy>('/api/admin/security/password', {
      method: 'PATCH',
      token,
      body: { currentPassword, newPassword },
    }),

  adminUpdateSecurityPolicy: (
    token: string,
    payload: Partial<
      Pick<
        AdminSecurityPolicy,
        'maxFailedAttempts' | 'lockoutMinutes' | 'idleTimeoutMinutes' | 'maskSensitiveUi'
      >
    >,
  ) =>
    adminEncryptedRequest<AdminSecurityPolicy>('/api/admin/security/policy', {
      method: 'PATCH',
      token,
      body: payload,
    }),

  adminRevokeSessions: (token: string) =>
    adminEncryptedRequest<{ revoked: boolean; tokenVersion: number }>(
      '/api/admin/security/revoke-sessions',
      {
        method: 'POST',
        token,
      },
    ),

  adminClearLockouts: (token: string) =>
    adminEncryptedRequest<{ cleared: number; security: AdminSecurityPolicy }>(
      '/api/admin/security/clear-lockouts',
      {
        method: 'POST',
        token,
      },
    ),
};
