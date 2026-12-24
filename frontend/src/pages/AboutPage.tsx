import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { COMPANY_INFO, HERO_SLIDES } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';

const COMMITMENTS = [
  'Dòng xe Limousine 24 Cabin phòng nằm VIP đời mới, sạch sẽ và khử khuẩn liên tục.',
  'Có xe trung chuyển đưa đón tận nơi miễn phí trong nội thành TP. Đồng Hới.',
  'Cam kết tuyệt đối không bắt khách dọc đường, khởi hành đúng giờ niêm yết.',
  'Mỗi cabin trang bị rèm riêng tư, ghế massage, cổng sạc USB, màn hình LCD và Wi-Fi tốc độ cao.',
  'Tổng đài đặt vé duy nhất 0905.619.619 · Hotline CSKH 0777.88.7777 (Zalo tiếp nhận phản ánh & CSKH 24/7).',
];

export function AboutPage() {
  const { t } = useLanguage();

  const highlights = [
    {
      icon: ShieldCheck,
      title: t('An Toàn Tuyệt Đối', 'Absolute Safety'),
      desc: t(
        'Đội ngũ tài xế giàu kinh nghiệm, xe bảo dưỡng định kỳ nghiêm ngặt trước mỗi chuyến đi.',
        'Experienced drivers and strict pre-departure safety checks on every limousine.',
      ),
      boxClass: 'border-stone-200 bg-stone-50/80',
      iconClass: 'bg-red-50 text-[#991b1b]',
    },
    {
      icon: Sparkles,
      title: t('Tiện Nghi Cao Cấp', '5-Star Comfort'),
      desc: t(
        '24 cabin riêng biệt, ghế massage êm ái, rèm kéo kín đáo, màn hình LCD và sạc USB từng phòng.',
        '24 private sleeper cabins with massage chairs, curtains, LCD screens, and USB ports.',
      ),
      boxClass: 'border-amber-100 bg-amber-50/70',
      iconClass: 'bg-amber-100 text-[#d97706]',
    },
    {
      icon: Zap,
      title: t('Đặt Vé Nhanh Chóng', 'Fast Online Booking'),
      desc: t(
        'Chọn trực tiếp số cabin tầng trên/tầng dưới, điểm đón trung chuyển và xuất vé điện tử tức thì.',
        'Pick your exact cabin on either deck, set shuttle pickup, and receive an instant e-ticket.',
      ),
      boxClass: 'border-emerald-100 bg-emerald-50/70',
      iconClass: 'bg-emerald-100 text-emerald-600',
    },
  ];

  return (
    <div className="bg-[#fafaf9] py-12 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Centered Header matching thanhlien.vn/nhaxe/gioithieu.php */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full bg-red-50 px-4 py-1.5 text-xs font-extrabold tracking-wider text-[#991b1b] uppercase">
            {t('VỀ CHÚNG TÔI', 'ABOUT US')}
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1c1917] sm:text-4xl">
            {t(`Giới Thiệu ${COMPANY_INFO.brandName}`, `About ${COMPANY_INFO.brandName}`)}
          </h1>
          <p className="mt-2.5 text-sm text-gray-500 sm:text-base">
            {t(
              'Tiên phong dịch vụ vận tải hành khách Limousine 24 Cabin cao cấp tuyến Quảng Bình – Quảng Trị – Huế – Đà Nẵng',
              'Premier 24-cabin VIP Limousine transport connecting Quang Binh – Quang Tri – Hue – Da Nang',
            )}
          </p>
        </div>

        {/* Single Elevated White Card matching gioithieu.php */}
        <div className="mt-10 space-y-8 rounded-3xl border border-gray-100 bg-white p-6 shadow-lg sm:p-10">
          <div className="space-y-3 text-[15px] leading-7 text-gray-700">
            <p>
              <strong className="text-[#1c1917]">
                {COMPANY_INFO.businessName} ({COMPANY_INFO.brandName})
              </strong>{' '}
              tự hào là đơn vị vận tải hành khách uy tín hàng đầu trên tuyến đường Nhân Trạch – Đồng
              Hới – Quảng Trị – Huế – Đà Nẵng và ngược lại. Với phương châm lấy sự an toàn, đúng giờ
              và hài lòng của hành khách làm kim chỉ nam, Hải Hà không ngừng nâng cấp đội xe
              Limousine 24 Cabin VIP hiện đại cùng dịch vụ xe trung chuyển miễn phí tại nội thành
              TP. Đồng Hới.
            </p>
          </div>

          {/* 3 Pastel Feature Boxes */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`rounded-2xl border p-5 transition-transform hover:-translate-y-0.5 ${item.boxClass}`}
                >
                  <span
                    className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl ${item.iconClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="text-base font-extrabold text-[#1c1917]">{item.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{item.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Vision & Commitments Checklist */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6">
            <h2 className="mb-4 text-lg font-extrabold text-[#1c1917]">
              {t('Tầm Nhìn & Cam Kết Dịch Vụ', 'Vision & Service Commitments')}
            </h2>
            <ul className="space-y-3 text-[15px] text-gray-700">
              {COMMITMENTS.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#b91c1c]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Fleet Photo Showcase */}
          <div>
            <h2 className="mb-4 text-lg font-extrabold text-[#1c1917]">
              {t('Hình Ảnh Đội Xe & Nội Thất Cabin', 'Fleet & Cabin Gallery')}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {HERO_SLIDES.slice(0, 4).map((slide) => (
                <figure
                  key={slide.src}
                  className="overflow-hidden rounded-2xl border border-gray-100 bg-gray-100 shadow-xs"
                >
                  <img
                    src={slide.src}
                    alt={slide.alt}
                    loading="lazy"
                    className="aspect-16/10 w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </figure>
              ))}
            </div>
          </div>

          <div className="pt-2 text-center">
            <Link
              to="/lichtrinh"
              className="tl-btn-sky inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-8 text-base font-extrabold text-white"
            >
              <span>{t('Xem lịch trình & Đặt vé ngay', 'View Schedules & Book Now')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
