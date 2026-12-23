export type RouteDirection = 'qb-dn' | 'dn-qb';

export interface ScheduleTrip {
  id: string;
  direction: RouteDirection;
  departureTime: string;
  arrivalEstimate: string;
  pickupPoint: string;
  dropoffPoint: string;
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
  status: 'confirmed' | 'cancelled';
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
  createdAt: string;
}

export interface DatabaseSchema {
  trips: ScheduleTrip[];
  popularRouteGroups: PopularRouteGroup[];
  news: NewsArticle[];
  bookings: BookingTicket[];
  contacts: ContactMessage[];
}
