import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Headset } from 'lucide-react';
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
import { COMPANY_INFO } from './data/busData';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function FloatingSupportButton() {
  const { t } = useLanguage();
  return (
    <a
      href={`tel:${COMPANY_INFO.hotlineRaw}`}
      aria-label={`${t('Hỗ trợ trực tuyến tổng đài', 'Call support hotline')} ${COMPANY_INFO.hotline}`}
      title={`${t('Gọi tổng đài', 'Call hotline')} ${COMPANY_INFO.hotline}`}
      className="fixed right-4 bottom-6 z-30 flex h-13 w-13 items-center justify-center rounded-full border border-[#FFE4E0] bg-white text-[#F5232D] shadow-[0_4px_16px_rgba(0,0,0,0.16)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5232D]"
    >
      <Headset className="h-6 w-6" aria-hidden="true" />
    </a>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <BookingProvider>
          <ScrollToTop />
          <div className="flex min-h-dvh flex-col bg-white">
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
            <FloatingSupportButton />
          </div>
        </BookingProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
