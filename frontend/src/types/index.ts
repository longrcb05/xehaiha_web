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
