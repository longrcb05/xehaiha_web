import { Link } from 'react-router-dom';
import { Facebook, Smartphone } from 'lucide-react';
import { COMPANY_INFO } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';
import { VEXERE_OPERATOR_URL } from '../utils/vexere';
import { BrandEmblem } from './BrandEmblem';

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="mt-auto w-full bg-[#FFF7F5] text-[15px] leading-6 text-[#111111]">
      <div className="mx-auto max-w-[1128px] px-4 py-10 sm:py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left Zone (~52%): Hotline, Emblem, Company Details, App & Social */}
          <div className="space-y-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[15px] font-medium text-[#D60B15] uppercase">
                  {t('Tổng đài đặt vé & CSKH', 'Booking & Customer Care')}
                </p>
                <a
                  href={`tel:${COMPANY_INFO.hotlineRaw}`}
                  className="mt-0.5 inline-block text-3xl font-medium tracking-tight text-[#F5232D] tabular-nums hover:opacity-85"
                >
                  {COMPANY_INFO.hotline}
                </a>
              </div>

              <BrandEmblem variant="footer" />
            </div>

            <div className="space-y-1.5">
              <p className="text-[15px] font-medium text-[#D60B15] uppercase">
                {t(COMPANY_INFO.businessName, 'Hai Ha Passenger Transport Household Business')}
              </p>
              <p>
                <span className="text-[#637280]">{t('Địa chỉ:', 'Address:')} </span>
                <span className="text-[#000000]">{COMPANY_INFO.address}</span>
              </p>
              <p>
                <span className="text-[#637280]">Email: </span>
                <a
                  href={`mailto:${COMPANY_INFO.email}`}
                  className="text-[#D60B15] hover:underline"
                >
                  {COMPANY_INFO.email}
                </a>
              </p>
              <div className="flex flex-wrap gap-x-10 gap-y-1">
                <p>
                  <span className="text-[#637280]">{t('Điện thoại:', 'Phone:')} </span>
                  <a
                    href={`tel:${COMPANY_INFO.hotlineRaw}`}
                    className="text-[#000000] tabular-nums hover:text-[#D60B15]"
                  >
                    {COMPANY_INFO.hotline}
                  </a>
                </p>
                <p>
                  <span className="text-[#637280]">Hotline: </span>
                  <a
                    href={`tel:${COMPANY_INFO.hotlineSecondaryRaw}`}
                    className="font-medium text-[#000000] tabular-nums hover:text-[#D60B15]"
                  >
                    {COMPANY_INFO.hotlineSecondary}
                  </a>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 pt-2 sm:grid-cols-2">
              <div>
                <p className="mb-2.5 text-sm font-medium text-[#D60B15] uppercase">
                  {t('ĐẶT VÉ TIỆN LỢI', 'QUICK BOOKING')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={VEXERE_OPERATOR_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#28A745] px-3 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('Đặt vé Vexere', 'Book on Vexere')}</span>
                  </a>
                  <Link
                    to="/tracuu"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#111111] px-3 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <span>{t('Tra cứu vé', 'Ticket Lookup')}</span>
                  </Link>
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-sm font-medium text-[#D60B15] uppercase">
                  {t('KẾT NỐI CHÚNG TÔI', 'CONNECT WITH US')}
                </p>
                <div className="flex items-center gap-3">
                  <a
                    href={COMPANY_INFO.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook Nhà Xe Hải Hà"
                    title="Facebook Nhà Xe Hải Hà"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-xs transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877F2]"
                  >
                    <Facebook className="h-4 w-4 fill-current" aria-hidden="true" />
                  </a>
                  <a
                    href={COMPANY_INFO.zaloUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Zalo Nhà Xe Hải Hà (0905.619.619)"
                    title="Zalo Nhà Xe Hải Hà"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0068FF] text-white shadow-xs transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0068FF]"
                  >
                    <svg
                      viewBox="0 0 40 40"
                      className="h-6 w-6"
                      aria-hidden="true"
                    >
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
                        fontFamily="Inter Tight, system-ui, sans-serif"
                      >
                        Zalo
                      </text>
                    </svg>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Right Zone (~48%): 2 Navigation Link Columns */}
          <div className="grid grid-cols-2 gap-8 lg:col-span-6 lg:pl-8">
            <div>
              <h2 className="mb-4 text-[15px] font-medium text-[#D60B15]">
                Hải Hà Limousine
              </h2>
              <ul className="space-y-2.5">
                {[
                  { to: '/ve-chung-toi', label: t('Về chúng tôi', 'About Us') },
                  { to: '/lichtrinh', label: t('Lịch trình', 'Schedules') },
                  { to: '/tintuc', label: t('Tin tức & Sự kiện', 'News & Events') },
                  { to: '/lienhe', label: t('Chính sách bảo mật', 'Privacy Policy') },
                  { to: '/lienhe', label: t('Chính sách giao nhận vé', 'Ticket Delivery Policy') },
                ].map((item) => (
                  <li key={item.label} className="flex items-center gap-2.5">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C4C4C4]"
                      aria-hidden="true"
                    />
                    <Link
                      to={item.to}
                      className="text-[15px] text-[#000000] transition-colors hover:text-[#D60B15]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="mb-4 text-[15px] font-medium text-[#D60B15]">
                {t('Hỗ trợ', 'Support')}
              </h2>
              <ul className="space-y-2.5">
                {[
                  { to: '/tracuu', label: t('Tra cứu thông tin đặt vé', 'Booking Lookup') },
                  { to: '/lienhe', label: t('Hướng dẫn đặt vé', 'Booking Guide') },
                  { to: '/lienhe', label: t('Chính sách thanh toán', 'Payment Policy') },
                  {
                    to: '/lienhe',
                    label: t('Chính sách đổi trả & hủy vé', 'Cancellation & Refund Policy'),
                  },
                ].map((item) => (
                  <li key={item.label} className="flex items-center gap-2.5">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C4C4C4]"
                      aria-hidden="true"
                    />
                    <Link
                      to={item.to}
                      className="text-[15px] text-[#000000] transition-colors hover:text-[#D60B15]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Solid Vibrant Red Copyright Bar */}
      <div className="w-full bg-[#F5232D] px-4 py-2.5 text-center text-[14px] text-white sm:text-[15px]">
        &copy; 2026 |{' '}
        {t(
          `Bản quyền thuộc về ${COMPANY_INFO.legalName} (${COMPANY_INFO.brandName})`,
          `Copyright © ${COMPANY_INFO.brandName}`,
        )}{' '}
        | {t('Người đại diện', 'Representative')}: {COMPANY_INFO.representative}
      </div>
    </footer>
  );
}
