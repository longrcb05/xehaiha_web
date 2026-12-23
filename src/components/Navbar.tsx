import { useEffect, useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, PhoneCall, Smartphone, Ticket, X } from 'lucide-react';
import { COMPANY_INFO } from '../data/busData';
import { useBooking } from '../context/BookingContext';
import { BrandEmblem } from './BrandEmblem';

const NAV_ITEMS = [
  { to: '/', label: 'TRANG CHỦ' },
  { to: '/lichtrinh', label: 'LỊCH TRÌNH' },
  { to: '/tracuu', label: 'TRA CỨU VÉ' },
  { to: '/tintuc', label: 'TIN TỨC' },
  { to: '/lienhe', label: 'LIÊN HỆ' },
  { to: '/ve-chung-toi', label: 'VỀ CHÚNG TÔI' },
] as const;

export function Navbar() {
  const { pathname } = useLocation();
  const { tickets } = useBooking();
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileMenuId = useId();

  const isHome = pathname === '/';
  const confirmedCount = tickets.filter((t) => t.status === 'confirmed').length;

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={`tqd-header-bg relative w-full text-white ${
        isHome ? 'min-h-[152px] lg:h-[220px]' : 'min-h-[68px] lg:h-[136px]'
      }`}
    >
      {/* Signature centered white curved trapezoid shield notch (Desktop) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 hidden -translate-x-1/2 lg:block"
      >
        <svg width="296" height="60" viewBox="0 0 296 60" fill="none">
          <path
            d="M0 0H296L266 44C259.5 53.5 248.5 60 236 60H60C47.5 60 36.5 53.5 30 44L0 0Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-[1128px] px-4">
        {/* Desktop Top Utility Row (h-20) */}
        <div className="hidden h-[72px] items-center justify-between lg:flex">
          {/* Left utilities: VI selector + App shortcut */}
          <div className="flex items-center gap-3 text-[13px] font-medium text-white/95">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#DA251D] text-[10px] text-[#FFFF00] ring-1 ring-white/40"
                aria-hidden="true"
              >
                ★
              </span>
              <span>VI</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </span>

            <span className="h-4 w-px bg-white/30" aria-hidden="true" />

            <Link
              to="/tracuu"
              className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-85"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#D60B15]">
                <Smartphone className="h-3 w-3" aria-hidden="true" />
              </span>
              <span>Tra cứu nhanh</span>
              {confirmedCount > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[11px] font-semibold">
                  {confirmedCount}
                </span>
              )}
            </Link>
          </div>

          {/* Center Emblem sitting inside the white trapezoid notch */}
          <Link
            to="/"
            aria-label="Hải Hà Limousine — Trang chủ"
            className="absolute top-1.5 left-1/2 -translate-x-1/2 transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <BrandEmblem />
          </Link>

          {/* Right White Pill Button (Hotline 24/7) */}
          <a
            href={`tel:${COMPANY_INFO.hotlineRaw}`}
            className="inline-flex h-9 items-center gap-2.5 rounded-full bg-white px-4 text-sm font-semibold text-[#111111] shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F5232D]/10 text-[#F5232D]">
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="tabular-nums">{COMPANY_INFO.hotline}</span>
          </a>
        </div>

        {/* Desktop Centered Navigation Row */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden items-center justify-center pt-1 lg:flex"
        >
          <ul className="flex items-center justify-center gap-2">
            {NAV_ITEMS.map((item) => {
              const isCurrent =
                item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`block min-w-[120px] px-3 pb-3 text-center text-sm tracking-wide uppercase transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      isCurrent
                        ? 'border-b-4 border-white font-bold text-white'
                        : 'border-b-4 border-transparent font-medium text-white/90 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Mobile Header Row (< 1024px) */}
        <div className="flex h-16 items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls={mobileMenuId}
            aria-label={mobileOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            {mobileOpen ? (
              <X className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Menu className="h-6 w-6" aria-hidden="true" />
            )}
          </button>

          <Link to="/" aria-label="Hải Hà Limousine — Trang chủ">
            <BrandEmblem compact />
          </Link>

          <a
            href={`tel:${COMPANY_INFO.hotlineRaw}`}
            aria-label={`Gọi tổng đài ${COMPANY_INFO.hotline}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#D60B15] shadow-sm"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Mobile Slide-down Navigation Drawer */}
      {mobileOpen && (
        <div
          id={mobileMenuId}
          className="relative z-30 border-t border-white/15 bg-white px-4 pt-3 pb-5 text-[#111111] shadow-xl lg:hidden"
        >
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const isCurrent =
                item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`flex min-h-12 items-center justify-between rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                      isCurrent
                        ? 'border-l-4 border-[#F5232D] bg-[#FFF7F5] text-[#D60B15]'
                        : 'text-[#111111] hover:bg-neutral-100'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.to === '/tracuu' && confirmedCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F0] px-2.5 py-0.5 text-xs font-semibold text-[#D60B15]">
                        <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                        {confirmedCount} vé
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 border-t border-neutral-100 pt-4">
            <a
              href={`tel:${COMPANY_INFO.hotlineRaw}`}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F5232D] px-4 py-3 text-sm font-semibold text-white"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              <span>Tổng đài đặt vé 24/7: {COMPANY_INFO.hotline}</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
