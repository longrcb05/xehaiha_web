export type RouteDirection = 'qb-dn' | 'dn-qb';

export interface PickupStopSchedule {
  location: string;
  time: string;
}

export interface ScheduleTrip {
  id: string;
  direction: RouteDirection;
  plateNumber?: string;
  departureTime: string;
  arrivalEstimate: string;
  pickupPoint: string;
  dropoffPoint: string;
  pickupStops?: PickupStopSchedule[];
  vehicle: string;
  price: number;
  totalCabins: number;
  defaultBookedCabins: string[];
}

export interface PopularRouteGroup {
  id: string;
  origin: string;
  image: string;
  items: {
    destination: string;
    meta: string;
    price: number;
    tripId: string;
  }[];
}

export interface NewsArticle {
  id: string;
  title: string;
  date: string;
  category: string;
  image: string;
  excerpt: string;
  paragraphs: string[];
  bullets?: string[];
  closingNote?: string;
}

export type BookingStatus = 'pending_payment' | 'confirmed' | 'cancelled' | 'expired';
export type PaymentStatus = 'unpaid' | 'pending_verification' | 'paid';

export interface BookingTicket {
  ticketCode: string;
  tripId: string;
  direction: RouteDirection;
  routeLabel: string;
  travelDate: string;
  departureTime: string;
  pickupPoint: string;
  dropoffPoint: string;
  vehicle: string;
  cabins: string[];
  totalPrice: number;
  passengerName: string;
  passengerPhone: string;
  passengerNote?: string;
  status: BookingStatus;
  paymentMethod?: 'vietqr' | 'counter';
  paymentStatus?: PaymentStatus;
  holdExpiresAt?: string;
  supportRequestedAt?: string;
  paidAt?: string;
  transactionRef?: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  branch: string;
  name: string;
  email?: string;
  phone: string;
  subject?: string;
  message: string;
  status?: 'new' | 'resolved';
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  detail: string;
  actor: string;
  timestamp: string;
}

export interface SystemSettings {
  onlineBookingEnabled: boolean;
  onlineBookingNotice: string;
  shuttleAreaNote: string;
  ticketLookupUrl: string;
  vietQrBankId: string;
  vietQrAccountNo: string;
  vietQrAccountName: string;
  vietQrTemplate: 'compact2' | 'compact' | 'qr_only' | 'print';
  updatedAt: string;
}

export interface AdminSecurityConfig {
  securityCodeHash?: string;
  adminPasswordHash?: string;
  maxFailedAttempts: number;
  lockoutMinutes: number;
  idleTimeoutMinutes: number;
  maskSensitiveUi: boolean;
  tokenVersion: number;
  gateVersion: number;
  updatedAt: string;
}

export interface DatabaseSchema {
  trips: ScheduleTrip[];
  popularRouteGroups: PopularRouteGroup[];
  news: NewsArticle[];
  bookings: BookingTicket[];
  contacts: ContactMessage[];
  lockedCabins?: Record<string, string[]>;
  settings?: SystemSettings;
  security?: AdminSecurityConfig;
  activityLogs?: ActivityLog[];
}
