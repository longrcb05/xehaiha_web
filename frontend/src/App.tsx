import { useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Facebook, PhoneCall, Ticket } from 'lucide-react';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { BookingProvider } from './context/BookingContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { BookingModal } from './components/BookingModal';
import { HomePage } from './pages/HomePage';
import { SchedulePage } from './pages/SchedulePage';
import { TicketLookupPage } from './pages/TicketLookupPage';
import { NewsPage } from './pages/NewsPage';
import { ContactPage } from './pages/ContactPage';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { COMPANY_INFO } from './data/busData';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function FloatingContactDock() {
  const { t } = useLanguage();
  return (
    <div
      aria-label={t('Kênh hỗ trợ nhanh', 'Quick support channels')}
      className="fixed right-4 bottom-5 z-30 flex flex-col items-center gap-2.5 sm:right-5 sm:bottom-6"
    >
      {/* 1. Bouncing Red Phone Hotline */}
      <a
        href={`tel:${COMPANY_INFO.hotlineRaw}`}
        aria-label={`${t('Gọi tổng đài đặt vé', 'Call booking hotline')} ${COMPANY_INFO.hotline}`}
        title={`${t('Tổng đài', 'Hotline')}: ${COMPANY_INFO.hotline}`}
        className="float-phone-bounce flex h-13 w-13 items-center justify-center rounded-full bg-[#b91c1c] text-white shadow-[0_8px_20px_rgba(220,38,38,0.4)] ring-4 ring-white/80 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c]"
      >
        <PhoneCall className="h-6 w-6" aria-hidden="true" />
      </a>

      {/* 2. Zalo Feedback & Customer Care */}
      <a
        href={COMPANY_INFO.zaloUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t(
          'Zalo CSKH & Phản ánh Nhà Xe Hải Hà (Không nhận đặt vé)',
          'Zalo Customer Care & Feedback (No bookings)',
        )}
        title={t(
          'Zalo CSKH & Phản ánh (Đặt vé gọi 0905.619.619)',
          'Zalo Customer Care & Feedback (Call 0905.619.619 to book)',
        )}
        className="flex h-13 w-13 items-center justify-center rounded-full bg-[#0068FF] text-white shadow-[0_8px_18px_rgba(0,104,255,0.35)] ring-4 ring-white/80 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0068FF]"
      >
        <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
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
      </a>

      {/* 3. Facebook Page */}
      <a
        href={COMPANY_INFO.facebookUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Facebook Nhà Xe Hải Hà"
        title="Facebook Nhà Xe Hải Hà"
        className="flex h-13 w-13 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-[0_8px_18px_rgba(24,119,242,0.35)] ring-4 ring-white/80 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877F2]"
      >
        <Facebook className="h-6 w-6 fill-current" aria-hidden="true" />
      </a>

      {/* 4. Quick Book Ticket */}
      <Link
        to="/lichtrinh"
        aria-label={t('Đặt vé nhanh', 'Quick booking')}
        title={t('Đặt vé xe nhanh', 'Book bus ticket')}
        className="tl-sky-gradient flex h-13 w-13 items-center justify-center rounded-full text-white shadow-[0_8px_20px_rgba(220,38,38,0.4)] ring-4 ring-white/80 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c]"
      >
        <Ticket className="h-6 w-6" aria-hidden="true" />
      </Link>
    </div>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  if (isAdminRoute) {
    return (
      <>
        <ScrollToTop />
        <Routes>
          <Route path="/admin/*" element={<AdminPage />} />
        </Routes>
      </>
    );
  }

  return (
    <>
      <ScrollToTop />
      <div className="flex min-h-dvh flex-col bg-[#fafaf9]">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/lichtrinh" element={<SchedulePage />} />
            <Route path="/tracuu" element={<TicketLookupPage />} />
            <Route path="/tintuc" element={<NewsPage />} />
            <Route path="/lienhe" element={<ContactPage />} />
            <Route path="/ve-chung-toi" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
        <BookingModal />
        <FloatingContactDock />
      </div>
    </>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <BookingProvider>
          <AppShell />
        </BookingProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
