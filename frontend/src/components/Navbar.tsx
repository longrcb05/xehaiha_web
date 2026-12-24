import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, ChevronDown, Globe, Menu, PhoneCall, Ticket, X } from 'lucide-react';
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

  const navItems: { to: string; label: string; external?: boolean }[] = [
    { to: '/', label: t('Trang chủ', 'Home') },
    { to: '/ve-chung-toi', label: t('Giới thiệu', 'About Us') },
    { to: COMPANY_INFO.ticketLookupUrl, label: t('Tra cứu', 'Lookup'), external: true },
    { to: '/lichtrinh', label: t('Đặt vé', 'Book Ticket') },
    { to: '/tintuc', label: t('Tin tức', 'News') },
    { to: '/lienhe', label: t('Liên hệ', 'Contact') },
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
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#DA251D] text-[10px] text-[#FFFF00] ring-1 ring-gray-200"
        aria-hidden="true"
      >
        ★
      </span>
    ) : (
      <span
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1E3A8A] text-[9px] font-bold text-white ring-1 ring-gray-200"
        aria-hidden="true"
      >
        EN
      </span>
    );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-gray-200/90 bg-white/95 shadow-[0_1px_10px_rgba(28,25,27,0.06)] backdrop-blur-md">
      <div className="mx-auto flex h-[73px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo */}
        <Link
          to="/"
          aria-label={`${COMPANY_INFO.brandName} — ${t('Trang chủ', 'Home')}`}
          className="shrink-0 transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b91c1c]"
        >
          <span className="hidden sm:inline-flex">
            <BrandEmblem variant="header" />
          </span>
          <span className="inline-flex sm:hidden">
            <BrandEmblem variant="mobile" />
          </span>
        </Link>

        {/* Center: Clean Horizontal Navigation Links */}
        <nav
          aria-label={t('Điều hướng chính', 'Primary navigation')}
          className="hidden items-center lg:flex"
        >
          <ul className="flex items-center gap-1 xl:gap-2">
            {navItems.map((item) => {
              const isCurrent =
                !item.external &&
                (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to));
              return (
                <li key={item.to}>
                  {item.external ? (
                    <a
                      href={item.to}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative rounded-xl px-2.5 py-2 text-[14px] font-semibold text-gray-600 transition-colors hover:bg-gray-50 hover:text-[#b91c1c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c] xl:px-3.5 xl:text-[15px]"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      to={item.to}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`relative rounded-xl px-2.5 py-2 text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c] xl:px-3.5 xl:text-[15px] ${
                        isCurrent
                          ? 'bg-red-50/90 font-bold text-[#991b1b]'
                          : 'font-semibold text-gray-600 hover:bg-gray-50 hover:text-[#b91c1c]'
                      }`}
                    >
                      {item.label}
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute right-3.5 bottom-0.5 left-3.5 h-0.5 rounded-full bg-[#b91c1c]"
                        />
                      )}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Right: Language Switcher (VI / EN) + Hotline / Quick CTA Pill */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <div ref={langRef} className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((prev) => !prev)}
              aria-expanded={langMenuOpen}
              aria-controls={langMenuId}
              aria-label={t('Chuyển đổi ngôn ngữ', 'Switch language')}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 text-xs font-bold text-gray-700 transition-colors hover:border-red-200 hover:bg-red-50/70 hover:text-[#991b1b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c]"
            >
              {renderFlagBadge(lang)}
              <span>{lang === 'vi' ? 'VI' : 'EN'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-gray-500 transition-transform ${
                  langMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {langMenuOpen && (
              <div
                id={langMenuId}
                role="menu"
                className="absolute top-12 right-0 z-50 w-44 overflow-hidden rounded-2xl border border-gray-200 bg-white py-1.5 text-gray-900 shadow-xl"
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
                        ? 'bg-red-50/90 font-semibold text-[#991b1b]'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {renderFlagBadge(option.code)}
                      <span>{option.label}</span>
                    </span>
                    {lang === option.code && (
                      <Check className="h-4 w-4 text-[#b91c1c]" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <a
            href={`tel:${COMPANY_INFO.hotlineRaw}`}
            className="tl-btn-sky inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c]"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">{COMPANY_INFO.hotline}</span>
          </a>
        </div>

        {/* Mobile Right Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
            aria-label={t('Chuyển sang Tiếng Anh', 'Switch to Vietnamese')}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 text-xs font-bold text-gray-700"
          >
            <Globe className="h-3.5 w-3.5 text-[#b91c1c]" aria-hidden="true" />
            <span>{lang.toUpperCase()}</span>
          </button>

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
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 transition-colors hover:border-red-200 hover:text-[#991b1b] focus-visible:outline-2 focus-visible:outline-[#b91c1c]"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Slide-down Navigation Drawer */}
      {mobileOpen && (
        <div
          id={mobileMenuId}
          className="border-t border-gray-100 bg-white px-4 pt-3 pb-5 text-gray-900 shadow-xl lg:hidden"
        >
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isCurrent =
                !item.external &&
                (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to));
              return (
                <li key={item.to}>
                  {item.external ? (
                    <a
                      href={item.to}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                    >
                      <span>{item.label}</span>
                    </a>
                  ) : (
                    <Link
                      to={item.to}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                        isCurrent
                          ? 'bg-red-50/90 font-bold text-[#991b1b]'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <span>{item.label}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Mobile Language Selector */}
          <div className="mt-3 flex items-center gap-2 border-t border-gray-100 pt-3">
            <button
              type="button"
              onClick={() => setLang('vi')}
              className={`flex-1 rounded-xl border py-2 text-xs font-bold transition-colors ${
                lang === 'vi'
                  ? 'border-[#b91c1c] bg-red-50 text-[#991b1b]'
                  : 'border-gray-200 text-gray-600'
              }`}
            >
              Tiếng Việt (VI)
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`flex-1 rounded-xl border py-2 text-xs font-bold transition-colors ${
                lang === 'en'
                  ? 'border-[#b91c1c] bg-red-50 text-[#991b1b]'
                  : 'border-gray-200 text-gray-600'
              }`}
            >
              English (EN)
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              to="/lichtrinh"
              className="tl-btn-sky flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-white"
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              <span>{t('Đặt vé ngay', 'Book Now')}</span>
            </Link>
            <a
              href={`tel:${COMPANY_INFO.hotlineRaw}`}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#1c191b] px-3 py-2.5 text-xs font-bold text-[#fbbf24]"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">{COMPANY_INFO.hotline}</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
