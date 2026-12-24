import { ExternalLink, Phone, Search, ShieldCheck, Ticket } from 'lucide-react';
import { COMPANY_INFO } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';

export function TicketLookupPage() {
  const { t } = useLanguage();

  return (
    <div className="bg-[#fafaf9] py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-stone-200 bg-white p-7 text-center shadow-[0_14px_38px_rgba(28,25,27,0.08)] sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-4 py-1.5 text-xs font-extrabold tracking-wider text-[#991b1b] uppercase">
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
            {t('HỆ THỐNG TRA CỨU VÉ SBUS', 'SBUS E-TICKET LOOKUP PORTAL')}
          </span>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#1c1917] sm:text-4xl">
            {t('Tra Cứu Vé Điện Tử Hải Hà', 'Hai Ha E-Ticket Lookup')}
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-gray-500 sm:text-base">
            {t(
              'Hệ thống tra cứu vé điện tử của Nhà Xe Hải Hà được đồng bộ trực tiếp trên cổng Sbus. Bấm nút bên dưới để mở trang tra cứu chính thức.',
              'Hai Ha Limousine e-ticket lookup is powered directly by the official Sbus portal. Click below to check your booking.',
            )}
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={COMPANY_INFO.ticketLookupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tl-btn-sky inline-flex h-13 w-full items-center justify-center gap-2 rounded-2xl px-8 text-base font-extrabold text-white sm:w-auto"
            >
              <Search className="h-5 w-5" aria-hidden="true" />
              <span>{t('Chuyển đến trang Tra cứu vé', 'Open Ticket Lookup Portal')}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400">
            <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>{COMPANY_INFO.ticketLookupUrl}</span>
          </p>

          <div className="mt-8 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-gray-600">
            <p className="font-medium">
              {t(
                'Cần hỗ trợ kiểm tra vé nhanh hoặc thay đổi lịch trình?',
                'Need quick ticket assistance or schedule changes?',
              )}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
              <a
                href={`tel:${COMPANY_INFO.hotlineRaw}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1c191b] px-4 py-2 font-bold text-[#fbbf24] hover:opacity-95"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t('Tổng đài', 'Hotline')}: {COMPANY_INFO.hotline}
                </span>
              </a>
              <a
                href={COMPANY_INFO.zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-xl bg-[#0068FF] px-4 py-2 font-bold text-white transition-opacity hover:opacity-90"
              >
                {t('Zalo CSKH & Phản ánh', 'Zalo Care & Feedback')} ({COMPANY_INFO.hotline})
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
