import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, ChevronDown, Globe, Menu, PhoneCall, X } from 'lucide-react';
import { COMPANY_INFO } from '../data/busData';
import { useLanguage, type Language } from '../context/LanguageContext';
import { BrandEmblem } from './BrandEmblem';

export function Navbar() {
  const { pathname } = useLocation();
  const { lang, setLang, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const mobileMenuId = useId();
  const langMenuId = useId();
  const langRef = useRef<HTMLDivElement>(null);

  const isHome = pathname === '/';

  const navItems = [
    { to: '/', label: t('TRANG CHỦ', 'HOME') },
    { to: '/lichtrinh', label: t('LỊCH TRÌNH', 'SCHEDULES') },
    { to: '/tracuu', label: t('TRA CỨU VÉ', 'TICKET LOOKUP') },
    { to: '/tintuc', label: t('TIN TỨC', 'NEWS') },
    { to: '/lienhe', label: t('LIÊN HỆ', 'CONTACT') },
    { to: '/ve-chung-toi', label: t('VỀ CHÚNG TÔI', 'ABOUT US') },
  ];

  useEffect(() => {
    setMobileOpen(false);
    setLangMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen && !langMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setLangMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [mobileOpen, langMenuOpen]);

  const handleSelectLanguage = (nextLang: Language) => {
    setLang(nextLang);
    setLangMenuOpen(false);
  };

  const renderFlagBadge = (code: Language) =>
    code === 'vi' ? (
      <span
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#DA251D] text-[10px] text-[#FFFF00] ring-1 ring-white/40"
        aria-hidden="true"
      >
        ★
      </span>
    ) : (
      <span
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1E3A8A] text-[9px] font-bold text-white ring-1 ring-white/40"
        aria-hidden="true"
      >
        EN
      </span>
    );

  return (
    <header
      className={`tqd-header-bg relative w-full text-white ${
        isHome ? 'min-h-[144px] lg:h-[220px]' : 'min-h-[68px] lg:h-[136px]'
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

      <div className="relative z-20 mx-auto max-w-[1128px] px-4">
        {/* Desktop Top Utility Row */}
        <div className="hidden h-[72px] items-center justify-between lg:flex">
          {/* Left: Language Switcher (VI / EN) only */}
          <div ref={langRef} className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((prev) => !prev)}
              aria-expanded={langMenuOpen}
              aria-controls={langMenuId}
              aria-label={t('Chuyển đổi ngôn ngữ', 'Switch language')}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-white/10 px-3 text-[13px] font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {renderFlagBadge(lang)}
              <span>{lang === 'vi' ? 'VI' : 'EN'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 opacity-90 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {langMenuOpen && (
              <div
                id={langMenuId}
                role="menu"
                className="absolute top-11 left-0 z-50 w-44 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white py-1.5 text-[#111111] shadow-xl"
              >
                {(
                  [
                    { code: 'vi' as Language, label: 'Tiếng Việt (VI)' },
                    { code: 'en' as Language, label: 'English (EN)' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.code}
                    type="button"
                    role="menuitemradio"
                    aria-checked={lang === option.code}
                    onClick={() => handleSelectLanguage(option.code)}
                    className={`flex w-full items-center justify-between px-3.5 py-2 text-sm font-medium transition-colors ${
                      lang === option.code
                        ? 'bg-[#FFF7F5] text-[#D60B15]'
                        : 'text-[#111111] hover:bg-neutral-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {renderFlagBadge(option.code)}
                      <span>{option.label}</span>
                    </span>
                    {lang === option.code && (
                      <Check className="h-4 w-4 text-[#F5232D]" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Center Emblem sitting inside the white trapezoid notch */}
          <Link
            to="/"
            aria-label={`${COMPANY_INFO.brandName} — ${t('Trang chủ', 'Home')}`}
            className="absolute top-1.5 left-1/2 -translate-x-1/2 transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <BrandEmblem variant="header" />
          </Link>

          {/* Right White Pill Button (Hotline) */}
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
          aria-label={t('Điều hướng chính', 'Primary navigation')}
          className="hidden items-center justify-center pt-1 lg:flex"
        >
          <ul className="flex items-center justify-center gap-2">
            {navItems.map((item) => {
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
            aria-label={
              mobileOpen
                ? t('Đóng menu điều hướng', 'Close navigation menu')
                : t('Mở menu điều hướng', 'Open navigation menu')
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            {mobileOpen ? (
              <X className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Menu className="h-6 w-6" aria-hidden="true" />
            )}
          </button>

          <Link to="/" aria-label={`${COMPANY_INFO.brandName} — ${t('Trang chủ', 'Home')}`}>
            <BrandEmblem variant="mobile" />
          </Link>

          {/* Compact mobile language toggle */}
          <button
            type="button"
            onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
            aria-label={t('Chuyển sang Tiếng Anh', 'Switch to Vietnamese')}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-bold text-white"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang.toUpperCase()}</span>
          </button>
        </div>
      </div>

      {/* Mobile Slide-down Navigation Drawer */}
      {mobileOpen && (
        <div
          id={mobileMenuId}
          className="relative z-30 border-t border-white/15 bg-white px-4 pt-3 pb-5 text-[#111111] shadow-xl lg:hidden"
        >
          <ul className="space-y-1">
            {navItems.map((item) => {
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
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Mobile Language Selector */}
          <div className="mt-3 flex items-center gap-2 border-t border-neutral-100 pt-3">
            <button
              type="button"
              onClick={() => setLang('vi')}
              className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                lang === 'vi'
                  ? 'border-[#F5232D] bg-[#FFF7F5] text-[#D60B15]'
                  : 'border-[#E5E7EB] text-[#637280]'
              }`}
            >
              Tiếng Việt (VI)
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                lang === 'en'
                  ? 'border-[#F5232D] bg-[#FFF7F5] text-[#D60B15]'
                  : 'border-[#E5E7EB] text-[#637280]'
              }`}
            >
              English (EN)
            </button>
          </div>

          <div className="mt-3">
            <a
              href={`tel:${COMPANY_INFO.hotlineRaw}`}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F5232D] px-4 py-3 text-sm font-semibold text-white"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              <span>
                {t('Tổng đài đặt vé & CSKH', 'Booking & Support')}: {COMPANY_INFO.hotline}
              </span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
