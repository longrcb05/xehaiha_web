import type { DatabaseSchema, SystemSettings } from '../types/index.js';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  onlineBookingEnabled: true,
  onlineBookingNotice:
    'Hệ thống tạm ngưng đặt vé online trên website. Quý khách vui lòng gọi Tổng đài đặt vé 0905.619.619 để giữ chỗ nhanh nhất (Zalo chỉ tiếp nhận phản ánh & CSKH).',
  shuttleAreaNote: 'Miễn phí xe trung chuyển đón trả tận nơi trong nội thành TP. Đồng Hới',
  ticketLookupUrl: 'https://tracuuve.sbus.vn/',
  vietQrBankId: 'MB',
  vietQrAccountNo: '0777887777',
  vietQrAccountName: 'NGUYEN NHAT HAI',
  vietQrTemplate: 'compact2',
  updatedAt: '2026-12-24T00:00:00.000Z',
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

type RouteZone = 'qb' | 'qt' | 'hue' | 'dn';

const ZONE_KEYWORDS: { zone: RouteZone; keywords: string[] }[] = [
  {
    zone: 'qb',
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
  { zone: 'hue', keywords: ['huế', 'hue'] },
  { zone: 'dn', keywords: ['đà nẵng', 'da nang'] },
];

function detectRouteZone(text: string): RouteZone | null {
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
  originText?: string,
  destinationText?: string,
): { routeLabel: string; direction: 'qb-dn' | 'dn-qb'; price: number; pickupLabel: string; dropoffLabel: string } | null {
  if (!originText || !destinationText) return null;
  const oz = detectRouteZone(originText);
  const dz = detectRouteZone(destinationText);
  if (!oz || !dz || oz === dz) return null;

  const cleanO = originText.trim();
  const cleanD = destinationText.trim();

  if (oz === 'qb' && dz === 'dn')
    return { routeLabel: `${cleanO} → ${cleanD}`, direction: 'qb-dn', price: 350000, pickupLabel: cleanO, dropoffLabel: cleanD };
  if (oz === 'qb' && dz === 'hue')
    return { routeLabel: `${cleanO} → ${cleanD}`, direction: 'qb-dn', price: 250000, pickupLabel: cleanO, dropoffLabel: cleanD };
  if (oz === 'qt' && dz === 'hue')
    return { routeLabel: `${cleanO} → ${cleanD}`, direction: 'qb-dn', price: 180000, pickupLabel: cleanO, dropoffLabel: cleanD };
  if (oz === 'qt' && dz === 'dn')
    return { routeLabel: `${cleanO} → ${cleanD}`, direction: 'qb-dn', price: 250000, pickupLabel: cleanO, dropoffLabel: cleanD };
  if (oz === 'dn' && dz === 'qb')
    return { routeLabel: `${cleanO} → ${cleanD}`, direction: 'dn-qb', price: 350000, pickupLabel: cleanO, dropoffLabel: cleanD };
  if (oz === 'dn' && dz === 'qt')
    return { routeLabel: `${cleanO} → ${cleanD}`, direction: 'dn-qb', price: 250000, pickupLabel: cleanO, dropoffLabel: cleanD };
  if (oz === 'hue' && dz === 'qt')
    return { routeLabel: `${cleanO} → ${cleanD}`, direction: 'dn-qb', price: 180000, pickupLabel: cleanO, dropoffLabel: cleanD };
  if (oz === 'hue' && dz === 'qb')
    return { routeLabel: `${cleanO} → ${cleanD}`, direction: 'dn-qb', price: 250000, pickupLabel: cleanO, dropoffLabel: cleanD };

  return null;
}

export const VALID_CABIN_CODES = new Set([
  'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12',
  'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'B12',
  'A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09',
  'B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08', 'B09',
]);

export const INITIAL_DB: DatabaseSchema = {
  trips: [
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
  ],
  popularRouteGroups: [
    {
      id: 'from-dong-hoi',
      origin: 'Đồng Hới',
      image: '/images/avata6.jpg',
      items: [
        { destination: 'Huế', meta: '170km - 3 giờ 30 phút', price: 250000, tripId: 'qb-dn-1100' },
        { destination: 'Đà Nẵng', meta: '270km - 5 giờ 30 phút', price: 350000, tripId: 'qb-dn-1100' },
      ],
    },
    {
      id: 'from-quang-tri',
      origin: 'Quảng Trị',
      image: '/images/avata7.jpg',
      items: [
        { destination: 'Huế', meta: '75km - 1 giờ 30 phút', price: 180000, tripId: 'qb-dn-1100' },
        { destination: 'Đà Nẵng', meta: '175km - 3 giờ 30 phút', price: 250000, tripId: 'qb-dn-1100' },
      ],
    },
    {
      id: 'from-da-nang',
      origin: 'Đà Nẵng',
      image: '/images/avata8.jpg',
      items: [
        { destination: 'Đồng Hới', meta: '270km - 5 giờ 30 phút', price: 350000, tripId: 'dn-qb-1045' },
        { destination: 'Hồ Xá', meta: '195km - 4 giờ', price: 250000, tripId: 'dn-qb-1045' },
        { destination: 'Đông Hà', meta: '175km - 3 giờ 30 phút', price: 250000, tripId: 'dn-qb-1630' },
      ],
    },
  ],
  news: [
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
  ],
  bookings: [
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
  ],
  contacts: [],
};
