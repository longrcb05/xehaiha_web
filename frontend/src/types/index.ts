export type RouteDirection = 'qb-dn' | 'dn-qb';

export interface PopularRoute {
  id: string;
  title: string;
  origin: string;
  destination: string;
  direction: RouteDirection;
  duration: string;
  distance: string;
  vehicle: string;
  price: number;
  image: string;
  highlights: string[];
}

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
  status: 'new' | 'resolved';
  createdAt: string;
}

export interface AdminTripStatus extends ScheduleTrip {
  occupiedCabins: string[];
  adminLockedCabins: string[];
  onlineBookedCabins: string[];
  pendingHoldCabins?: string[];
  availableCount: number;
  occupancyRate: number;
  dateBookingsCount: number;
  dateRevenue: number;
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

export interface AdminSecurityPolicy {
  hasCustomSecurityCode: boolean;
  hasCustomPassword: boolean;
  maxFailedAttempts: number;
  lockoutMinutes: number;
  idleTimeoutMinutes: number;
  maskSensitiveUi: boolean;
  tokenVersion: number;
  lockedIpCount: number;
  e2eEncryptionActive: boolean;
  updatedAt: string;
}

export interface AdminOverviewData {
  selectedDate: string;
  health: {
    status: string;
    service: string;
    runtime: string;
    storageMode?: string;
    uptimeSeconds: number;
    timestamp: string;
    totalTrips: number;
    totalNews: number;
  };
  kpis: {
    totalRevenue: number;
    dateRevenue: number;
    totalBookings: number;
    confirmedBookings: number;
    pendingPaymentBookings?: number;
    cancelledBookings: number;
    totalBookedSeats: number;
    occupancyRateForDate: number;
    totalContacts: number;
    unreadContacts: number;
  };
  revenueByDirection: {
    qbDn: { label: string; revenue: number; tickets: number; seats: number };
    dnQb: { label: string; revenue: number; tickets: number; seats: number };
  };
  revenueByDate: { date: string; revenue: number; tickets: number; seats: number }[];
  tripsStatus: AdminTripStatus[];
  bookings: BookingTicket[];
  contacts: ContactMessage[];
  news: NewsArticle[];
  lockedCabins: Record<string, string[]>;
  settings: SystemSettings;
  security?: AdminSecurityPolicy;
  activityLogs?: ActivityLog[];
}
