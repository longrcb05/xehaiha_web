import { Link } from 'react-router-dom';
import { Facebook, Mail, MapPin, PhoneCall } from 'lucide-react';
import { COMPANY_INFO } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';
import { BrandEmblem } from './BrandEmblem';

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="mt-auto w-full border-t border-[#2f2628] bg-[#1c191b] text-sm text-stone-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Column 1 (5 cols): Brand Identity, Intro, Social & Quick Actions */}
          <div className="space-y-5 lg:col-span-5">
            <BrandEmblem variant="footer" />

            <p className="max-w-md text-sm leading-relaxed text-stone-300/90">
              {t(
                'Đơn vị vận tải hành khách chất lượng cao chuyên tuyến Quảng Bình – Quảng Trị – Huế – Đà Nẵng. Mang đến không gian phòng nằm Limousine 24 Cabin riêng tư, vận hành đúng giờ, hỗ trợ xe trung chuyển tại TP. Đồng Hới và đồng hành phục vụ khách hàng 24/7.',
                'Trusted passenger transport specialist serving Quang Binh – Quang Tri – Hue – Da Nang. Offering private 24-cabin VIP Limousine comfort, punctual departures, complimentary shuttle pickup in Dong Hoi City, and 24/7 dedicated customer care.',
              )}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={COMPANY_INFO.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook Nhà Xe Hải Hà"
                title="Facebook Nhà Xe Hải Hà"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1877F2] px-3.5 text-xs font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5"
              >
                <Facebook className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Facebook</span>
              </a>

              <a
                href={COMPANY_INFO.zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Zalo CSKH & Phản ánh Nhà Xe Hải Hà (Không nhận đặt vé)"
                title="Zalo tiếp nhận phản ánh & CSKH (Không nhận đặt vé)"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0068FF] px-3.5 text-xs font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5"
              >
                <svg viewBox="0 0 40 40" className="h-5 w-5" aria-hidden="true">
                  <path
                    d="M20 4C10.6 4 3 10.6 3 18.8c0 4.5 2.3 8.5 6 11.2-.2 2.2-1 4.2-2.2 5.6 2.8-.2 5.7-1.1 7.8-2.6 1.7.5 3.5.7 5.4.7 9.4 0 17-6.6 17-14.9C37 10.6 29.4 4 20 4Z"
                    fill="#FFFFFF"
                  />
                  <text
                    x="20"
                    y="23"
                    textAnchor="middle"
                    fill="#0068FF"
                    fontSize="11.5"
                    fontWeight="800"
                    fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                  >
                    Zalo
                  </text>
                </svg>
                <span>{t('Zalo CSKH & Phản ánh', 'Zalo Care & Feedback')}</span>
              </a>
            </div>
          </div>

          {/* Column 2 (4 cols): Contact Details & Hotlines */}
          <div className="space-y-4 lg:col-span-4">
            <h2 className="text-base font-extrabold tracking-wide text-white uppercase">
              {t('Liên Hệ', 'Contact Information')}
            </h2>

            <p className="text-sm font-bold text-red-300 uppercase">
              {t(COMPANY_INFO.businessName, 'Hai Ha Passenger Transport Household Business')}
            </p>

            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-[#fbbf24]" aria-hidden="true" />
                <div>
                  <span className="block text-xs text-stone-400">
                    {t('Tổng đài đặt vé (24/7)', 'Booking Hotline (24/7)')}
                  </span>
                  <a
                    href={`tel:${COMPANY_INFO.hotlineRaw}`}
                    className="text-xl font-extrabold tracking-tight text-[#fbbf24] tabular-nums hover:underline"
                  >
                    {COMPANY_INFO.hotline}
                  </a>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-[#fbbf24]" aria-hidden="true" />
                <div>
                  <span className="text-stone-400">{t('Hotline CSKH:', 'Customer Care:')} </span>
                  <a
                    href={`tel:${COMPANY_INFO.hotlineSecondaryRaw}`}
                    className="font-bold text-[#fbbf24] tabular-nums hover:underline"
                  >
                    {COMPANY_INFO.hotlineSecondary}
                  </a>
                  <span className="mt-0.5 block text-[11px] text-stone-400">
                    {t(
                      'Zalo chỉ tiếp nhận phản ánh & CSKH (không nhận đặt vé).',
                      'Zalo is for feedback & customer care only (no bookings).',
                    )}
                  </span>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                <span className="leading-relaxed text-stone-100">{COMPANY_INFO.address}</span>
              </li>

              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                <a
                  href={`mailto:${COMPANY_INFO.email}`}
                  className="text-stone-300 transition-colors hover:text-white hover:underline"
                >
                  {COMPANY_INFO.email}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3 (3 cols): Policies & Navigation */}
          <div className="space-y-4 lg:col-span-3">
            <h2 className="text-base font-extrabold tracking-wide text-white uppercase">
              {t('Chính Sách & Hỗ Trợ', 'Policies & Support')}
            </h2>

            <ul className="space-y-2.5 text-sm">
              {[
                { to: '/ve-chung-toi', label: t('Về chúng tôi', 'About Us'), external: false },
                { to: '/lichtrinh', label: t('Lịch trình & Đặt vé', 'Schedules & Booking'), external: false },
                { to: COMPANY_INFO.ticketLookupUrl, label: t('Tra cứu vé điện tử', 'E-Ticket Lookup'), external: true },
                { to: '/tintuc', label: t('Tin tức & Thông báo', 'News & Announcements'), external: false },
                { to: '/lienhe', label: t('Quy định đặt vé & Đổi chuyến', 'Ticket & Schedule Policy'), external: false },
                { to: '/lienhe', label: t('Quy định hành lý & bảo mật', 'Luggage & Privacy Policy'), external: false },
                { to: '/admin', label: t('Quản trị hệ thống', 'System Management'), external: false },
              ].map((item) => (
                <li key={item.label}>
                  {item.external ? (
                    <a
                      href={item.to}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-stone-300 transition-colors hover:text-white"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-red-400/80" aria-hidden="true" />
                      <span>{item.label}</span>
                    </a>
                  ) : (
                    <Link
                      to={item.to}
                      className="inline-flex items-center gap-2 text-stone-300 transition-colors hover:text-white"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-red-400/80" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Copyright Strip */}
      <div className="border-t border-[#2a2224] bg-[#141214] px-4 py-4 text-center text-xs text-stone-400 sm:text-sm">
        &copy; 2026 |{' '}
        {t(
          `Bản quyền thuộc về ${COMPANY_INFO.legalName} (${COMPANY_INFO.brandName})`,
          `Copyright © ${COMPANY_INFO.brandName}`,
        )}{' '}
        | {t('Người đại diện', 'Representative')}:{' '}
        <span className="font-semibold text-white">{COMPANY_INFO.representative}</span>
      </div>
    </footer>
  );
}
