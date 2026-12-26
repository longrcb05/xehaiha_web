import type { BookingTicket, NewsArticle, PopularRoute, ScheduleTrip } from '../types';

export const COMPANY_INFO = {
  brandName: 'Hải Hà Limousine',
  legalName: 'Nhà Xe Hải Hà',
  businessName: 'Hộ kinh doanh xe khách Hải Hà',
  representative: 'Nguyễn Nhật Hải',
  logoUrl: '/images/logo-haiha.jpg',
  slogan: 'Tận tâm trên mọi hành trình',
  tagline: 'Tận tâm trên mọi hành trình — Phục vụ 24/7',
  hotline: '0905.619.619',
  hotlineRaw: '0905619619',
  hotlineSecondary: '0777.88.7777',
  hotlineSecondaryRaw: '0777887777',
  facebookUrl: 'https://www.facebook.com/NhaXeHaiHa',
  zaloUrl: 'https://zalo.me/0905619619',
  ticketLookupUrl: 'https://tracuuve.sbus.vn/',
  email: 'xehaihaqb@gmail.com',
  address: '79 Đội Cung, Phường Đồng Thuận, Tỉnh Quảng Trị',
  mapEmbedUrl:
    'https://maps.google.com/maps?q=79+%C4%90%E1%BB%99i+Cung,+Ph%C6%B0%E1%BB%9Dng+%C4%90%E1%BB%93ng+Thu%E1%BA%ADn,+T%E1%BB%89nh+Qu%E1%BA%A3ng+Tr%E1%BB%8B&hl=vi&z=16&output=embed',
};

export const STOP_LOCATIONS = [
  'Đồng Hới',
  'Nhân Trạch',
  'Quang Phú',
  'Lệ Thủy',
  'Dinh Mười',
  'Cam Liên',
  'Ngã 3 Sa Lung',
  'Châu Thị',
  'Ngã 3 Hiền Lương',
  'Hồ Xá',
  'Gio Linh',
  'Đông Hà',
  'Quảng Trị',
  'Thị Xã Quảng Trị',
  'Ngã 3 Long Hưng',
  'Huế',
  'Đà Nẵng',
] as const;

export type RouteZone = 'qb' | 'qt' | 'hue' | 'dn';

export interface ResolvedSegment {
  originLabel: string;
  destinationLabel: string;
  routeLabel: string;
  direction: 'qb-dn' | 'dn-qb';
  price: number;
  meta: string;
}

const ZONE_KEYWORDS: { zone: RouteZone; canonical: string; keywords: string[] }[] = [
  {
    zone: 'qb',
    canonical: 'Đồng Hới',
    keywords: [
      'quảng bình',
      'quang binh',
      'đồng hới',
      'dong hoi',
      'nhân trạch',
      'nhan trach',
      'quang phú',
      'quang phu',
      'lệ thủy',
      'le thuy',
      'dinh mười',
      'dinh muoi',
      'cam liên',
      'cam lien',
    ],
  },
  {
    zone: 'qt',
    canonical: 'Quảng Trị',
    keywords: [
      'quảng trị',
      'quang tri',
      'hồ xá',
      'ho xa',
      'đông hà',
      'dong ha',
      'thị xã quảng trị',
      'thi xa quang tri',
      'gio linh',
      'sa lung',
      'châu thị',
      'chau thi',
      'hiền lương',
      'hien luong',
      'long hưng',
      'long hung',
    ],
  },
  {
    zone: 'hue',
    canonical: 'Huế',
    keywords: ['huế', 'hue'],
  },
  {
    zone: 'dn',
    canonical: 'Đà Nẵng',
    keywords: ['đà nẵng', 'da nang'],
  },
];

export function detectRouteZone(text: string): RouteZone | null {
  const q = text.trim().toLowerCase();
  if (!q) return null;
  for (const entry of ZONE_KEYWORDS) {
    if (entry.keywords.some((kw) => q.includes(kw) || kw.includes(q))) {
      return entry.zone;
    }
  }
  return null;
}

export function resolveSegmentPricing(
  originText: string,
  destinationText: string,
): ResolvedSegment | null {
  const originZone = detectRouteZone(originText);
  const destZone = detectRouteZone(destinationText);
  if (!originZone || !destZone || originZone === destZone) return null;

  const cleanOrigin = originText.trim();
  const cleanDest = destinationText.trim();

  // North -> South (qb -> qt -> hue -> dn)
  if (originZone === 'qb' && destZone === 'dn') {
    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      routeLabel: `${cleanOrigin} → ${cleanDest}`,
      direction: 'qb-dn',
      price: 350000,
      meta: '270km - 5 giờ 30 phút',
    };
  }
  if (originZone === 'qb' && destZone === 'hue') {
    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      routeLabel: `${cleanOrigin} → ${cleanDest}`,
      direction: 'qb-dn',
      price: 250000,
      meta: '170km - 3 giờ 30 phút',
    };
  }
  if (originZone === 'qt' && destZone === 'hue') {
    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      routeLabel: `${cleanOrigin} → ${cleanDest}`,
      direction: 'qb-dn',
      price: 180000,
      meta: '75km - 1 giờ 30 phút',
    };
  }
  if (originZone === 'qt' && destZone === 'dn') {
    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      routeLabel: `${cleanOrigin} → ${cleanDest}`,
      direction: 'qb-dn',
      price: 250000,
      meta: '175km - 3 giờ 30 phút',
    };
  }

  // South -> North (dn -> hue -> qt -> qb)
  if (originZone === 'dn' && destZone === 'qb') {
    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      routeLabel: `${cleanOrigin} → ${cleanDest}`,
      direction: 'dn-qb',
      price: 350000,
      meta: '270km - 5 giờ 30 phút',
    };
  }
  if (originZone === 'dn' && destZone === 'qt') {
    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      routeLabel: `${cleanOrigin} → ${cleanDest}`,
      direction: 'dn-qb',
      price: 250000,
      meta: '175km - 3 giờ 30 phút',
    };
  }
  if (originZone === 'hue' && destZone === 'qt') {
    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      routeLabel: `${cleanOrigin} → ${cleanDest}`,
      direction: 'dn-qb',
      price: 180000,
      meta: '75km - 1 giờ 30 phút',
    };
  }
  if (originZone === 'hue' && destZone === 'qb') {
    return {
      originLabel: cleanOrigin,
      destinationLabel: cleanDest,
      routeLabel: `${cleanOrigin} → ${cleanDest}`,
      direction: 'dn-qb',
      price: 250000,
      meta: '170km - 3 giờ 30 phút',
    };
  }

  return null;
}

export const HERO_SLIDES = [
  { src: '/images/avata1.jpg', alt: 'Đội xe Hải Hà Limousine 24 Cabin sang trọng' },
  { src: '/images/avata2.jpg', alt: 'Nội thất phòng nằm riêng tư Hải Hà Limousine' },
  { src: '/images/avata3.jpg', alt: 'Hành trình êm ái tuyến Quảng Bình – Đà Nẵng' },
  { src: '/images/avata4.jpg', alt: 'Tiện nghi cabin cao cấp trên xe Hải Hà' },
  { src: '/images/avata5.jpg', alt: 'Dịch vụ trung chuyển tận nơi tại TP. Đồng Hới' },
  { src: '/images/avata6.jpg', alt: 'Không gian sạch sẽ, khử khuẩn tiêu chuẩn 5 sao' },
  { src: '/images/avata7.jpg', alt: 'Đội ngũ tài xế chuyên nghiệp Nhà Xe Hải Hà' },
  { src: '/images/avata8.jpg', alt: 'Chuyến xe đêm tiện nghi Quảng Bình – Đà Nẵng' },
];

export const FEATURED_SERVICES = [
  {
    id: 'cabin-vip',
    image: '/images/avata4.jpg',
    title: 'Limousine 24 Cabin VIP',
    subtitle: 'Phòng nằm riêng tư · Ghế massage · LCD riêng',
  },
  {
    id: 'trung-chuyen',
    image: '/images/avata5.jpg',
    title: 'Đưa Đón Tận Nơi TP. Đồng Hới',
    subtitle: 'Có xe trung chuyển đón trả miễn phí nội thành TP. Đồng Hới',
  },
  {
    id: 'an-toan',
    image: '/images/avata6.jpg',
    title: 'Cam Kết Không Bắt Khách Dọc Đường',
    subtitle: 'Khởi hành đúng giờ · Phục vụ tận tâm 24/7',
  },
];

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

export const POPULAR_ROUTE_GROUPS: PopularRouteGroup[] = [
  {
    id: 'from-dong-hoi',
    origin: 'Đồng Hới',
    image: '/images/avata6.jpg',
    items: [
      {
        destination: 'Huế',
        meta: '170km - 3 giờ 30 phút',
        price: 250000,
        tripId: 'qb-dn-1100',
      },
      {
        destination: 'Đà Nẵng',
        meta: '270km - 5 giờ 30 phút',
        price: 350000,
        tripId: 'qb-dn-1100',
      },
    ],
  },
  {
    id: 'from-quang-tri',
    origin: 'Quảng Trị',
    image: '/images/avata7.jpg',
    items: [
      {
        destination: 'Huế',
        meta: '75km - 1 giờ 30 phút',
        price: 180000,
        tripId: 'qb-dn-1100',
      },
      {
        destination: 'Đà Nẵng',
        meta: '175km - 3 giờ 30 phút',
        price: 250000,
        tripId: 'qb-dn-1100',
      },
    ],
  },
  {
    id: 'from-da-nang',
    origin: 'Đà Nẵng',
    image: '/images/avata8.jpg',
    items: [
      {
        destination: 'Đồng Hới',
        meta: '270km - 5 giờ 30 phút',
        price: 350000,
        tripId: 'dn-qb-1045',
      },
      {
        destination: 'Hồ Xá',
        meta: '195km - 4 giờ',
        price: 250000,
        tripId: 'dn-qb-1045',
      },
      {
        destination: 'Đông Hà',
        meta: '175km - 3 giờ 30 phút',
        price: 250000,
        tripId: 'dn-qb-1630',
      },
    ],
  },
];

export const POPULAR_ROUTES: PopularRoute[] = [
  {
    id: 'dong-hoi-da-nang',
    title: 'Đồng Hới – Đà Nẵng',
    origin: 'Đồng Hới',
    destination: 'Đà Nẵng',
    direction: 'qb-dn',
    duration: 'Dự kiến 5 tiếng 30 phút',
    distance: '~270 km',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    image: '/images/avata1.jpg',
    highlights: ['Trung chuyển nội thành', 'Rèm riêng tư & massage', 'Wi-Fi tốc độ cao'],
  },
  {
    id: 'nhan-trach-da-nang',
    title: 'Nhân Trạch – Đà Nẵng',
    origin: 'Nhân Trạch',
    destination: 'Đà Nẵng',
    direction: 'qb-dn',
    duration: 'Dự kiến 6 tiếng',
    distance: '~280 km',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    image: '/images/avata2.jpg',
    highlights: ['Đón tận điểm Nhân Trạch', 'Không bắt khách dọc đường', 'Nước suối & khăn lạnh'],
  },
  {
    id: 'le-thuy-da-nang',
    title: 'Lệ Thủy – Đà Nẵng',
    origin: 'Lệ Thủy',
    destination: 'Đà Nẵng',
    direction: 'qb-dn',
    duration: 'Dự kiến 5 tiếng',
    distance: '~220 km',
    vehicle: 'Limousine 24 Cabin',
    price: 300000,
    image: '/images/avata3.jpg',
    highlights: ['Giá vé tiết kiệm', 'Cổng sạc USB & LCD riêng', 'Đón trả đúng giờ'],
  },
];

export const SCHEDULE_TRIPS: ScheduleTrip[] = [
  {
    id: 'qb-dn-1100',
    direction: 'qb-dn',
    plateNumber: '74H-022.22',
    departureTime: '11:00',
    arrivalEstimate: '15:30',
    pickupPoint: 'Bến xe Đồng Hới',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    pickupStops: [
      { location: 'Quang Phú', time: '09:00' },
      { location: 'Nhân Trạch', time: '09:30' },
      { location: 'Bến xe Đồng Hới', time: '11:00' },
      { location: 'Hồ Xá', time: '11:50' },
      { location: 'Đông Hà', time: '12:20' },
    ],
    vehicle: 'Limousine giường phòng 24 chỗ',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'B1', 'B2'],
  },
  {
    id: 'qb-dn-2100',
    direction: 'qb-dn',
    plateNumber: '73H-013.72',
    departureTime: '21:00',
    arrivalEstimate: '01:30',
    pickupPoint: 'Bến xe Đồng Hới',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    pickupStops: [
      { location: 'Quang Phú', time: '18:50' },
      { location: 'Nhân Trạch', time: '19:00' },
      { location: 'Bến xe Đồng Hới', time: '21:00' },
      { location: 'Hồ Xá', time: '21:50' },
      { location: 'Đông Hà', time: '22:20' },
    ],
    vehicle: 'Limousine giường phòng 24 chỗ',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A7', 'B7'],
  },
  {
    id: 'dn-qb-1045',
    direction: 'dn-qb',
    plateNumber: '73H-013.72',
    departureTime: '10:45',
    arrivalEstimate: '15:15',
    pickupPoint: 'Bến Xe Trung tâm Đà Nẵng',
    dropoffPoint: 'Bến Xe Đồng Hới & Trung chuyển TP. Đồng Hới',
    pickupStops: [{ location: 'Bến Xe Trung tâm Đà Nẵng', time: '10:45' }],
    vehicle: 'Limousine giường phòng 24 chỗ',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A2', 'A5', 'B3', 'B6'],
  },
  {
    id: 'dn-qb-1630',
    direction: 'dn-qb',
    plateNumber: '74H-022.22',
    departureTime: '16:30',
    arrivalEstimate: '21:00',
    pickupPoint: 'Bến Xe Trung tâm Đà Nẵng',
    dropoffPoint: 'Bến Xe Đồng Hới & Trung chuyển TP. Đồng Hới',
    pickupStops: [{ location: 'Bến Xe Trung tâm Đà Nẵng', time: '16:30' }],
    vehicle: 'Limousine giường phòng 24 chỗ',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A1', 'A4', 'A8', 'B2', 'B5', 'B11'],
  },
];

export function resolveStopTimeForTrip(
  trip: ScheduleTrip,
  originText?: string,
  travelDate?: string,
  now: Date = new Date(),
): { time: string; pickupLabel: string } {
  const stops = trip.pickupStops ?? [];
  const q = (originText || '').trim().toLowerCase();
  if (q && stops.length > 0) {
    const matched = stops.find((s) => {
      const sl = s.location.toLowerCase();
      return sl.includes(q) || q.includes(sl);
    });
    if (matched) return { time: matched.time, pickupLabel: matched.location };
    if (q.includes('quảng trị') || q.includes('quang tri')) {
      const qtStops = stops.filter((s) => s.location === 'Hồ Xá' || s.location === 'Đông Hà');
      if (qtStops.length > 0) {
        const upcomingQt = travelDate
          ? qtStops.filter((s) => !isTripDeparted(travelDate, s.time, now))
          : qtStops;
        const effective = upcomingQt.length > 0 ? upcomingQt : qtStops;
        return {
          time: effective.map((s) => s.time).join(' / '),
          pickupLabel:
            effective.length === 1 ? effective[0].location : 'Hồ Xá / Đông Hà (Quảng Trị)',
        };
      }
    }
  }
  return { time: trip.departureTime, pickupLabel: trip.pickupPoint };
}

export const LOWER_DECK_CABINS = [
  'A1', 'A2',
  'A3', 'A4',
  'A5', 'A6',
  'A7', 'A8',
  'A9', 'A10',
  'A11', 'A12',
];

export const UPPER_DECK_CABINS = [
  'B1', 'B2',
  'B3', 'B4',
  'B5', 'B6',
  'B7', 'B8',
  'B9', 'B10',
  'B11', 'B12',
];

export interface StopPointOption {
  id: string;
  timeOffsetMinutes: number;
  title: string;
  address: string;
  isPopular?: boolean;
  isShuttle?: boolean;
  mapQuery: string;
}

export function getPickupOptionsForTrip(trip: ScheduleTrip): StopPointOption[] {
  if (trip.direction === 'qb-dn') {
    const base: StopPointOption[] = [
      {
        id: 'shuttle-dh',
        timeOffsetMinutes: -30,
        title: 'Trung chuyển đón Thành phố Đồng Hới',
        address: '79 Đội Cung, Phường Đồng Thuận, Tỉnh Quảng Trị (Đón tận nơi nội thành Đồng Hới)',
        isPopular: true,
        isShuttle: true,
        mapQuery: '79 Đội Cung, Phường Đồng Thuận, Tỉnh Quảng Trị',
      },
      {
        id: 'bx-dh',
        timeOffsetMinutes: 0,
        title: 'Bến xe Đồng Hới',
        address: 'Bến xe Đồng Hới, Đường Nguyễn Hữu Cảnh, TP. Đồng Hới',
        mapQuery: 'Bến xe Đồng Hới',
      },
    ];
    if (trip.pickupPoint === 'Quang Phú' || trip.pickupPoint === 'Nhân Trạch') {
      base.unshift({
        id: 'custom-origin',
        timeOffsetMinutes: 0,
        title: `Điểm đón ${trip.pickupPoint}`,
        address: `Đón trực tiếp tại khu vực ${trip.pickupPoint}, Quảng Bình`,
        isPopular: true,
        mapQuery: `${trip.pickupPoint}, Quảng Bình`,
      });
    }
    return base;
  }

  return [
    {
      id: 'bx-dn',
      timeOffsetMinutes: 0,
      title: 'Bến xe trung tâm Đà Nẵng',
      address: '185 Tôn Đức Thắng, Phường Hòa Minh, Liên Chiểu, Đà Nẵng',
      isPopular: true,
      mapQuery: 'Bến xe trung tâm Đà Nẵng',
    },
    {
      id: 'shuttle-dn',
      timeOffsetMinutes: -30,
      title: 'Trung chuyển đón nội thành Đà Nẵng',
      address: 'Quận Hải Châu, Thanh Khê, Sân bay Quốc tế & các bệnh viện lớn Đà Nẵng',
      isShuttle: true,
      mapQuery: 'Sân bay quốc tế Đà Nẵng',
    },
  ];
}

export function getDropoffOptionsForTrip(trip: ScheduleTrip): StopPointOption[] {
  if (trip.direction === 'qb-dn') {
    return [
      {
        id: 'drop-bx-dn',
        timeOffsetMinutes: 0,
        title: 'Bến xe trung tâm Đà Nẵng',
        address: 'Bến xe trung tâm Đà Nẵng, Phường Hòa Minh, Liên Chiểu, Đà Nẵng',
        isPopular: true,
        mapQuery: 'Bến xe trung tâm Đà Nẵng',
      },
      {
        id: 'drop-shuttle-dn',
        timeOffsetMinutes: 20,
        title: 'Trung chuyển trả nội thành Đà Nẵng',
        address: 'Quận Hải Châu, Thanh Khê (bán kính 5km), Sân bay & Bệnh viện Đà Nẵng',
        isShuttle: true,
        mapQuery: 'Trung tâm thành phố Đà Nẵng',
      },
    ];
  }

  return [
    {
      id: 'drop-bx-dh',
      timeOffsetMinutes: 0,
      title: 'Bến xe Đồng Hới',
      address: 'Bến xe Đồng Hới, Đường Nguyễn Hữu Cảnh, TP. Đồng Hới',
      isPopular: true,
      mapQuery: 'Bến xe Đồng Hới',
    },
    {
      id: 'drop-shuttle-dh',
      timeOffsetMinutes: 15,
      title: 'Trung chuyển trả tận nơi TP. Đồng Hới / Quang Phú / Nhân Trạch',
      address: '79 Đội Cung, Phường Đồng Thuận, Tỉnh Quảng Trị & nội thành TP. Đồng Hới',
      isShuttle: true,
      mapQuery: '79 Đội Cung, Phường Đồng Thuận, Tỉnh Quảng Trị',
    },
  ];
}

export function addMinutesToTime(hhmm: string, deltaMinutes: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const total = ((h * 60 + m + deltaMinutes) % 1440 + 1440) % 1440;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

export const NEWS_ARTICLES: NewsArticle[] = [
  {
    id: 'khai-truong-limousine-vip',
    title: 'Khai trương tuyến xe Limousine VIP Quảng Bình – Đà Nẵng',
    date: '14/03/2026',
    category: 'Dịch vụ mới',
    image: '/images/news-limousine-vip.jpg',
    excerpt:
      'Nhà xe Hải Hà chính thức đưa vào khai thác dòng xe Limousine 24 cabin phòng nằm đẳng cấp, mang lại trải nghiệm êm ái và riêng tư tuyệt đối.',
    paragraphs: [
      'Nhằm đáp ứng nhu cầu di chuyển ngày càng cao của hành khách trên tuyến đường Quảng Bình – Đà Nẵng, Nhà xe Hải Hà chính thức đưa vào khai thác dòng xe Limousine 24 cabin phòng nằm VIP đời mới nhất.',
      'Những ưu điểm vượt trội của dòng xe mới bao gồm:',
    ],
    bullets: [
      'Thiết kế 24 phòng nằm độc lập, mang lại sự riêng tư tuyệt đối.',
      'Hệ thống ghế massage chống mỏi lưng suốt hành trình dài.',
      'Mỗi phòng đều có rèm che, cổng sạc USB, màn hình LCD giải trí và Wi-Fi tốc độ cao.',
      'Không gian xe được khử khuẩn liên tục, đảm bảo an toàn sức khỏe.',
    ],
    closingNote:
      'Quý khách có thể đặt vé trực tiếp qua tổng đài 0905.619.619 hoặc website để chọn đúng vị trí cabin mong muốn. Hân hạnh phục vụ quý khách bằng trọn tình xứ Quảng!',
  },
  {
    id: 'dat-ve-nhanh-qua-zalo',
    title: 'Kênh Zalo CSKH & Tiếp nhận phản ánh dịch vụ Nhà Xe Hải Hà',
    date: '10/03/2026',
    category: 'Hướng dẫn',
    image: '/images/news-zalo-booking.jpg',
    excerpt:
      'Đặt vé qua điện thoại vui lòng gọi duy nhất Tổng đài 0905.619.619. Kênh Zalo 0905.619.619 chuyên tiếp nhận phản ánh, góp ý và chăm sóc khách hàng 24/7.',
    paragraphs: [
      'Nhằm đảm bảo quy trình giữ chỗ chính xác, tránh trùng lặp và nâng cao chất lượng phục vụ, Nhà xe Hải Hà phân tách rõ kênh Đặt vé và kênh Chăm sóc Khách hàng (CSKH).',
      'Quý khách vui lòng lưu ý hai kênh liên hệ chính thức của nhà xe:',
    ],
    bullets: [
      'Đặt vé qua điện thoại: Gọi trực tiếp duy nhất Tổng đài đặt vé 0905.619.619 (hoặc đặt chọn cabin trực tiếp trên website).',
      'Kênh Zalo 0905.619.619: KHÔNG sử dụng để đặt vé — chỉ chuyên tiếp nhận phản ánh chất lượng dịch vụ, góp ý, hỗ trợ tìm hành lý thất lạc và CSKH sau chuyến đi.',
      'Mọi phản ánh gửi qua Zalo đều được bộ phận CSKH tiếp nhận và xử lý nhanh chóng 24/7.',
    ],
    closingNote:
      'Tổng đài đặt vé duy nhất: 0905.619.619 · Hotline CSKH: 0777.88.7777 — Tận tâm trên mọi hành trình!',
  },
  {
    id: 'trung-chuyen-dong-hoi',
    title: 'Thông báo dịch vụ xe trung chuyển đón trả tận nơi tại TP. Đồng Hới',
    date: '05/03/2026',
    category: 'Thông báo',
    image: '/images/news-shuttle-donghoi.jpg',
    excerpt:
      'Nhà xe Hải Hà hỗ trợ xe trung chuyển đón trả tận nơi miễn phí tại khu vực nội thành TP. Đồng Hới; đầu Đà Nẵng đón/trả cố định tại Bến xe Trung tâm Đà Nẵng.',
    paragraphs: [
      'Kính gửi quý hành khách, nhằm giúp hành trình di chuyển thuận tiện và đúng giờ nhất, Nhà xe Hải Hà xin thông tin rõ về phạm vi phục vụ xe trung chuyển của nhà xe.',
      'Cụ thể lịch trình đón trả của các chuyến Limousine 24 Cabin:',
    ],
    bullets: [
      'Tại TP. Đồng Hới: Có xe trung chuyển đón và trả khách tận nơi miễn phí trong khu vực nội thành TP. Đồng Hới.',
      'Tại Bến xe Đồng Hới & Văn phòng 79 Đội Cung: Đón trả trực tiếp trước giờ xe xuất bến.',
      'Tại TP. Đà Nẵng: Xe đón và trả hành khách cố định tại Bến xe Trung tâm Đà Nẵng (không chạy xe trung chuyển nội thành Đà Nẵng).',
    ],
    closingNote:
      'Quý khách cần xe trung chuyển tại TP. Đồng Hới vui lòng báo trước địa chỉ cụ thể khi đặt vé hoặc gọi tổng đài 0905.619.619 trước giờ chạy ít nhất 60 phút.',
  },
];

export const SEEDED_TICKETS: BookingTicket[] = [
  {
    ticketCode: 'HH260315',
    tripId: 'qb-dn-1100',
    direction: 'qb-dn',
    routeLabel: 'Quảng Bình → Đà Nẵng',
    travelDate: '2026-12-25',
    departureTime: '11:00',
    pickupPoint: 'Bến xe Đồng Hới',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    vehicle: 'Limousine 24 Cabin',
    cabins: ['A6', 'A7'],
    totalPrice: 700000,
    passengerName: 'Nguyễn Minh Quân',
    passengerPhone: '0905123456',
    passengerNote: 'Đón tại cổng chính Bến xe Đồng Hới',
    status: 'confirmed',
    createdAt: '2026-12-22T09:15:00.000Z',
  },
  {
    ticketCode: 'HH260320',
    tripId: 'dn-qb-1630',
    direction: 'dn-qb',
    routeLabel: 'Đà Nẵng → Quảng Bình',
    travelDate: '2026-12-26',
    departureTime: '16:30',
    pickupPoint: 'Bến Xe Trung tâm Đà Nẵng',
    dropoffPoint: 'Bến Xe, Nội thành TP. Đồng Hới, Quang Phú, Nhân Trạch',
    vehicle: 'Limousine 24 Cabin',
    cabins: ['B5'],
    totalPrice: 350000,
    passengerName: 'Trần Thị Thu Hà',
    passengerPhone: '0914888999',
    passengerNote: 'Hỗ trợ trung chuyển về 79 Đội Cung, Phường Đồng Thuận',
    status: 'confirmed',
    createdAt: '2026-12-22T14:30:00.000Z',
  },
];

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, delta: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function parseTimeToMinutes(timeStr: string): number | null {
  const times = extractTimeMinutesList(timeStr);
  return times.length > 0 ? times[0] : null;
}

export function extractTimeMinutesList(timeStr: string): number[] {
  const results: number[] = [];
  const regex = /(\d{1,2}):(\d{2})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(timeStr)) !== null) {
    const hh = Number(match[1]);
    const mm = Number(match[2]);
    if (!Number.isNaN(hh) && !Number.isNaN(mm) && hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      results.push(hh * 60 + mm);
    }
  }
  return results;
}

/**
 * Checks whether a bus trip's departure time on `travelDate` (YYYY-MM-DD) has already passed.
 * Supports both single ("11:00") and multi-stop ("11:50 / 12:20") strings — hides a trip
 * once all available departure times for that stop/route have passed.
 */
export function isTripDeparted(
  travelDate: string,
  departureTime: string,
  now: Date = new Date(),
): boolean {
  if (!travelDate) return false;
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (travelDate < todayIso) return true;
  if (travelDate > todayIso) return false;

  const minsList = extractTimeMinutesList(departureTime);
  if (minsList.length === 0) return false;
  const latestDepartureMin = Math.max(...minsList);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return latestDepartureMin <= nowMinutes;
}

export function formatDateVi(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getWeekdayVi(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const days = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  return days[d.getDay()] ?? '';
}
