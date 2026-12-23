import { Link } from 'react-router-dom';
import { Facebook, MessageCircle, Smartphone } from 'lucide-react';
import { COMPANY_INFO } from '../data/busData';
import { BrandEmblem } from './BrandEmblem';

export function Footer() {
  return (
    <footer className="mt-auto w-full bg-[#FFF7F5] text-[15px] leading-6 text-[#111111]">
      <div className="mx-auto max-w-[1128px] px-4 py-10 sm:py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left Zone (~52%): Hotline, Emblem, Company Details, App & Social */}
          <div className="space-y-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[15px] font-medium text-[#D60B15] uppercase">
                  TRUNG TÂM TỔNG ĐÀI &amp; CSKH
                </p>
                <a
                  href={`tel:${COMPANY_INFO.hotlineRaw}`}
                  className="mt-0.5 inline-block text-3xl font-medium tracking-tight text-[#F5232D] tabular-nums hover:opacity-85"
                >
                  {COMPANY_INFO.hotline.replace(/\./g, ' ')}
                </a>
              </div>

              <BrandEmblem />
            </div>

            <div className="space-y-1.5">
              <p className="text-[15px] font-medium text-[#D60B15] uppercase">
                CÔNG TY VẬN TẢI HÀNH KHÁCH {COMPANY_INFO.brandName}
              </p>
              <p>
                <span className="text-[#637280]">Địa chỉ: </span>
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
                  <span className="text-[#637280]">Điện thoại: </span>
                  <a
                    href={`tel:${COMPANY_INFO.hotlineRaw}`}
                    className="text-[#000000] tabular-nums hover:text-[#D60B15]"
                  >
                    {COMPANY_INFO.hotline.replace(/\./g, ' ')}
                  </a>
                </p>
                <p>
                  <span className="text-[#637280]">Phục vụ: </span>
                  <span className="text-[#000000]">24/7 (Kể cả Lễ, Tết)</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 pt-2 sm:grid-cols-2">
              <div>
                <p className="mb-2.5 text-sm font-medium text-[#D60B15] uppercase">
                  ĐẶT VÉ TIỆN LỢI
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/lichtrinh"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#28A745] px-3 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đặt vé Web</span>
                  </Link>
                  <Link
                    to="/tracuu"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#111111] px-3 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <span>Tra cứu vé</span>
                  </Link>
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-sm font-medium text-[#D60B15] uppercase">
                  KẾT NỐI CHÚNG TÔI
                </p>
                <div className="flex items-center gap-2.5">
                  <a
                    href={`tel:${COMPANY_INFO.hotlineRaw}`}
                    aria-label="Facebook Nhà Xe Hải Hà"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3B5998] text-white transition-transform hover:scale-105"
                  >
                    <Facebook className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <Link
                    to="/lienhe"
                    aria-label="Hỗ trợ Zalo Nhà Xe Hải Hà"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0068FF] text-white transition-transform hover:scale-105"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  </Link>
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
                  { to: '/ve-chung-toi', label: 'Về chúng tôi' },
                  { to: '/lichtrinh', label: 'Lịch trình' },
                  { to: '/tintuc', label: 'Tin tức & Sự kiện' },
                  { to: '/lienhe', label: 'Chính sách bảo mật' },
                  { to: '/lienhe', label: 'Chính sách giao nhận vé' },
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
              <h2 className="mb-4 text-[15px] font-medium text-[#D60B15]">Hỗ trợ</h2>
              <ul className="space-y-2.5">
                {[
                  { to: '/tracuu', label: 'Tra cứu thông tin đặt vé' },
                  { to: '/lienhe', label: 'Hướng dẫn đặt vé' },
                  { to: '/lienhe', label: 'Chính sách thanh toán' },
                  { to: '/lienhe', label: 'Chính sách đổi trả & hủy vé' },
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
        &copy; 2026 | Bản quyền thuộc về {COMPANY_INFO.legalName} ({COMPANY_INFO.brandName}) | Tuyến Quảng Bình – Đà Nẵng
      </div>
    </footer>
  );
}
