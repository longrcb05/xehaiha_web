import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { COMPANY_INFO, HERO_SLIDES } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';

const COMMITMENTS = [
  'Dòng xe Limousine 24 Cabin phòng nằm VIP đời mới, sạch sẽ và khử khuẩn liên tục.',
  'Đưa đón tận nơi miễn phí tại nội thành TP. Đồng Hới, Nhân Trạch, Quang Phú và trung tâm TP. Đà Nẵng.',
  'Cam kết tuyệt đối không bắt khách dọc đường, khởi hành đúng giờ niêm yết.',
  'Mỗi cabin trang bị rèm riêng tư, ghế massage, cổng sạc USB, màn hình LCD và Wi-Fi tốc độ cao.',
  'Tổng đài chăm sóc khách hàng phục vụ 24/7 kể cả ngày Lễ, Tết.',
];

export function AboutPage() {
  const { t } = useLanguage();
  return (
    <div className="bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[960px] space-y-8 px-4">
        <div className="text-center">
          <h1 className="text-[26px] font-semibold text-[#D60B15] uppercase sm:text-[30px]">
            {t(`VỀ ${COMPANY_INFO.brandName}`, `ABOUT ${COMPANY_INFO.brandName}`)}
          </h1>
          <p className="mt-2 text-base font-medium text-[#4A4A4A]">
            {t(
              'Tiên phong dịch vụ vận tải hành khách cao cấp tuyến Quảng Bình – Quảng Trị – Huế – Đà Nẵng',
              'Premier 24-cabin VIP Limousine transport connecting Quang Binh – Quang Tri – Hue – Da Nang',
            )}
          </p>
        </div>

        <div className="space-y-4 text-[15px] leading-7 text-[#111111]">
          <p>
            <strong>{COMPANY_INFO.legalName} ({COMPANY_INFO.brandName})</strong> tự hào là lựa chọn
            hàng đầu cho hành trình Nhân Trạch – Đồng Hới – Quảng Trị – Huế – Đà Nẵng và ngược lại.
            Với phương châm đặt sự an toàn và thoải mái của hành khách lên hàng đầu, chúng tôi
            không ngừng nâng cấp đội xe Limousine 24 Cabin hiện đại cùng đội ngũ tài xế giàu kinh
            nghiệm.
          </p>

          <ul className="space-y-3 rounded-2xl border border-[#FFE4E0] bg-[#FFF7F5] p-6">
            {COMMITMENTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[#111111]">
                <CheckCircle2
                  className="mt-1 h-4 w-4 shrink-0 text-[#F5232D]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Fleet Photo Showcase matching /ve-chung-toi editorial style */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {HERO_SLIDES.slice(0, 4).map((slide) => (
            <figure
              key={slide.src}
              className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-neutral-100"
            >
              <img
                src={slide.src}
                alt={slide.alt}
                loading="lazy"
                className="aspect-16/10 w-full object-cover"
              />
            </figure>
          ))}
        </div>

        <div className="pt-2 text-center">
          <Link
            to="/lichtrinh"
            className="inline-flex h-12 items-center justify-center rounded-full bg-[#F5232D] px-10 text-base font-medium text-white shadow-sm transition-colors hover:bg-[#D60B15]"
          >
            {t('Xem lịch trình & Đặt vé ngay', 'View Schedules & Book Now')}
          </Link>
        </div>
      </div>
    </div>
  );
}
