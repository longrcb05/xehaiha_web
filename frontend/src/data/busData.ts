import type { BookingTicket, NewsArticle, PopularRoute, ScheduleTrip } from '../types';

export const COMPANY_INFO = {
  brandName: 'Hải Hà Limousine',
  legalName: 'Nhà Xe Hải Hà',
  tagline: 'Hệ thống đặt vé xe Limousine 24 Cabin cao cấp — Phục vụ 24/7',
  hotline: '0905.619.619',
  hotlineRaw: '0905619619',
  email: 'xehaihaqb@gmail.com',
  address: '03 Lê Lợi, Phường Đồng Hới, Tỉnh Quảng Trị',
  mapEmbedUrl:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3780.264663363445!2d106.60298131538356!3d17.46974798802905!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31475727773263f7%3A0x6767666495364137!2zMDMgTMOqIEzhu6NpLCDEkOG7k25nIEjhu5tpLCBRdeG6o25nIELDrG5oLCBWaeG7h3QgTmFt!5e0!3m2!1svi!2s!4v1645678901234!5m2!1svi!2s',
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
  'Thị Xã Quảng Trị',
  'Ngã 3 Long Hưng',
  'Đà Nẵng',
] as const;

export const HERO_SLIDES = [
  { src: '/images/avata1.jpg', alt: 'Đội xe Hải Hà Limousine 24 Cabin sang trọng' },
  { src: '/images/avata2.jpg', alt: 'Nội thất phòng nằm riêng tư Hải Hà Limousine' },
  { src: '/images/avata3.jpg', alt: 'Hành trình êm ái tuyến Quảng Bình – Đà Nẵng' },
  { src: '/images/avata4.jpg', alt: 'Tiện nghi cabin cao cấp trên xe Hải Hà' },
  { src: '/images/avata5.jpg', alt: 'Dịch vụ trung chuyển tận nơi tại Đà Nẵng và Đồng Hới' },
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
    title: 'Đưa Đón Tận Nơi Miễn Phí',
    subtitle: 'Nội thành Đồng Hới & trung tâm TP. Đà Nẵng',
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
    image: '/images/avata1.jpg',
    items: [
      {
        destination: 'Đà Nẵng',
        meta: '270km - 5 giờ 30 phút',
        price: 350000,
        tripId: 'qb-dn-1100',
      },
      {
        destination: 'Huế',
        meta: '170km - 3 giờ 30 phút',
        price: 250000,
        tripId: 'qb-dn-1100',
      },
      {
        destination: 'Đông Hà (Quảng Trị)',
        meta: '100km - 2 giờ',
        price: 180000,
        tripId: 'qb-dn-2100',
      },
    ],
  },
  {
    id: 'from-nhan-trach',
    origin: 'Nhân Trạch',
    image: '/images/avata2.jpg',
    items: [
      {
        destination: 'Đà Nẵng',
        meta: '280km - 6 giờ',
        price: 350000,
        tripId: 'qb-dn-1000',
      },
      {
        destination: 'Quang Phú – Đà Nẵng',
        meta: '275km - 5 giờ 30 phút',
        price: 350000,
        tripId: 'qb-dn-0930',
      },
      {
        destination: 'Lệ Thủy – Đà Nẵng',
        meta: '220km - 5 giờ',
        price: 300000,
        tripId: 'qb-dn-1930',
      },
    ],
  },
  {
    id: 'from-da-nang',
    origin: 'Đà Nẵng',
    image: '/images/avata3.jpg',
    items: [
      {
        destination: 'TP. Đồng Hới',
        meta: '270km - 5 giờ 30 phút',
        price: 350000,
        tripId: 'dn-qb-1045',
      },
      {
        destination: 'Quang Phú',
        meta: '275km - 5 giờ 45 phút',
        price: 350000,
        tripId: 'dn-qb-1630',
      },
      {
        destination: 'Nhân Trạch',
        meta: '280km - 6 giờ',
        price: 350000,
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
    id: 'qb-dn-0930',
    direction: 'qb-dn',
    departureTime: '09:30',
    arrivalEstimate: '15:00',
    pickupPoint: 'Quang Phú',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A01', 'A02', 'A05', 'B02', 'B06'],
  },
  {
    id: 'qb-dn-1000',
    direction: 'qb-dn',
    departureTime: '10:00',
    arrivalEstimate: '16:00',
    pickupPoint: 'Nhân Trạch',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A03', 'A04', 'B01', 'B04'],
  },
  {
    id: 'qb-dn-1100',
    direction: 'qb-dn',
    departureTime: '11:00',
    arrivalEstimate: '16:30',
    pickupPoint: 'Bến xe Đồng Hới',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A01', 'A06', 'A07', 'B03', 'B08', 'B10'],
  },
  {
    id: 'qb-dn-1900',
    direction: 'qb-dn',
    departureTime: '19:00',
    arrivalEstimate: '00:30',
    pickupPoint: 'Quang Phú',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A02', 'A08', 'B05'],
  },
  {
    id: 'qb-dn-1930',
    direction: 'qb-dn',
    departureTime: '19:30',
    arrivalEstimate: '01:30',
    pickupPoint: 'Nhân Trạch',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A01', 'A09', 'A10', 'B02', 'B07'],
  },
  {
    id: 'qb-dn-2100',
    direction: 'qb-dn',
    departureTime: '21:00',
    arrivalEstimate: '02:30',
    pickupPoint: 'Bến xe Đồng Hới',
    dropoffPoint: 'Bến Xe Trung tâm Đà Nẵng',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A03', 'A04', 'A11', 'B01', 'B09', 'B12'],
  },
  {
    id: 'dn-qb-1045',
    direction: 'dn-qb',
    departureTime: '10:45',
    arrivalEstimate: '16:15',
    pickupPoint: 'Bến Xe Trung tâm Đà Nẵng',
    dropoffPoint: 'Bến Xe, Nội thành TP. Đồng Hới, Quang Phú, Nhân Trạch',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A02', 'A05', 'B03', 'B06'],
  },
  {
    id: 'dn-qb-1630',
    direction: 'dn-qb',
    departureTime: '16:30',
    arrivalEstimate: '22:00',
    pickupPoint: 'Bến Xe Trung tâm Đà Nẵng',
    dropoffPoint: 'Bến Xe, Nội thành TP. Đồng Hới, Quang Phú, Nhân Trạch',
    vehicle: 'Limousine 24 Cabin',
    price: 350000,
    totalCabins: 24,
    defaultBookedCabins: ['A01', 'A04', 'A08', 'B02', 'B05', 'B11'],
  },
];

export const LOWER_DECK_CABINS = [
  'A01', 'A02',
  'A03', 'A04',
  'A05', 'A06',
  'A07', 'A08',
  'A09', 'A10',
  'A11', 'A12',
];

export const UPPER_DECK_CABINS = [
  'B01', 'B02',
  'B03', 'B04',
  'B05', 'B06',
  'B07', 'B08',
  'B09', 'B10',
  'B11', 'B12',
];

export const NEWS_ARTICLES: NewsArticle[] = [
  {
    id: 'khai-truong-limousine-vip',
    title: 'Khai trương tuyến xe Limousine VIP Quảng Bình – Đà Nẵng',
    date: '14/03/2026',
    category: 'Dịch vụ mới',
    image: '/images/avata1.jpg',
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
      'Nhân dịp khai trương, nhà xe dành tặng ưu đãi giảm giá 10% cho 100 khách hàng đầu tiên đặt vé qua tổng đài hoặc website. Hãy nhanh tay trải nghiệm dịch vụ vận tải 5 sao cùng Hải Hà!',
  },
  {
    id: 'uu-dai-zalo-20',
    title: 'Ưu đãi giảm ngay 20% khi đặt vé khứ hồi qua Zalo',
    date: '10/03/2026',
    category: 'Khuyến mãi',
    image: '/images/avata2.jpg',
    excerpt:
      'Chương trình khuyến mãi đặc biệt chào đón mùa hè! Khách hàng đặt vé khứ hồi tuyến Đồng Hới – Đà Nẵng qua Zalo Official được giảm ngay 20%.',
    paragraphs: [
      'Mùa hè này, Nhà xe Hải Hà mang đến chương trình tri ân khách hàng cực lớn: Giảm ngay 20% giá vé khi quý khách đặt vé khứ hồi trực tiếp qua kênh Zalo Official của nhà xe.',
      'Cách thức nhận ưu đãi rất đơn giản:',
    ],
    bullets: [
      'Bước 1: Tìm kiếm "Nhà Xe Hải Hà" trên ứng dụng Zalo và bấm Quan tâm.',
      'Bước 2: Nhắn tin cho tư vấn viên với cú pháp: "ĐẶT VÉ KHỨ HỒI - HỌ TÊN - SĐT".',
      'Bước 3: Chốt lịch trình và nhận ngay mã giảm giá 20% trừ thẳng vào hóa đơn.',
    ],
    closingNote:
      'Lưu ý: Chương trình áp dụng từ ngày 15/03/2026 đến hết ngày 30/04/2026. Không áp dụng đồng thời cùng các chương trình khuyến mãi khác.',
  },
  {
    id: 'cap-nhat-diem-don-da-nang',
    title: 'Cập nhật thay đổi điểm đón trả khách tại TP. Đà Nẵng',
    date: '05/03/2026',
    category: 'Thông báo',
    image: '/images/avata3.jpg',
    excerpt:
      'Để thuận tiện hơn cho việc di chuyển của quý khách, Nhà xe Hải Hà thông báo cập nhật lộ trình xe trung chuyển đón/trả tận nơi tại trung tâm TP. Đà Nẵng.',
    paragraphs: [
      'Kính gửi quý hành khách, nhằm nâng cao chất lượng dịch vụ và tuân thủ các quy định về an toàn giao thông đô thị, Nhà xe Hải Hà xin thông báo điều chỉnh một số điểm đón/trả khách tại khu vực nội thành Đà Nẵng áp dụng từ tháng 04/2026.',
      'Cụ thể, xe trung chuyển của chúng tôi hỗ trợ đưa đón tận nơi miễn phí tại các khu vực:',
    ],
    bullets: [
      'Quận Hải Châu, Quận Thanh Khê (bán kính 5km từ Bến xe Trung tâm).',
      'Sân bay Quốc tế Đà Nẵng.',
      'Các bệnh viện lớn: Bệnh viện Đà Nẵng, Bệnh viện Phụ Sản – Nhi, Bệnh viện Ung Bướu.',
    ],
    closingNote:
      'Đối với hành khách ở khu vực xa hơn (Quận Sơn Trà, Ngũ Hành Sơn...), nhà xe hỗ trợ gọi taxi hoặc Grab với chi phí chia sẻ. Mong quý khách cập nhật thông tin để chuyến đi được suôn sẻ nhất.',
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
    cabins: ['A06', 'A07'],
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
    cabins: ['B05'],
    totalPrice: 350000,
    passengerName: 'Trần Thị Thu Hà',
    passengerPhone: '0914888999',
    passengerNote: 'Hỗ trợ trung chuyển về đường Lê Lợi',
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
