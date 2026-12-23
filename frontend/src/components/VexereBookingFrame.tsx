import { useEffect, useState } from 'react';
import { ExternalLink, Loader2, ShieldCheck, Star } from 'lucide-react';
import { COMPANY_INFO, formatDateVi } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';
import { buildVexereBookingUrl } from '../utils/vexere';
import type { RouteDirection } from '../types';

interface VexereBookingFrameProps {
  direction: RouteDirection;
  travelDate: string;
  heightClass?: string;
}

export function VexereBookingFrame({
  direction,
  travelDate,
  heightClass = 'h-[780px]',
}: VexereBookingFrameProps) {
  const { lang, t } = useLanguage();
  const [loading, setLoading] = useState(true);

  const vexereUrl = buildVexereBookingUrl({ direction, travelDate, lang });

  useEffect(() => {
    setLoading(true);
  }, [vexereUrl]);

  const routeLabel =
    direction === 'qb-dn'
      ? t('Quảng Bình → Đà Nẵng', 'Quang Binh → Da Nang')
      : t('Đà Nẵng → Quảng Bình', 'Da Nang → Quang Binh');

  return (
    <div className="overflow-hidden rounded-2xl border border-[#FFE4E0] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.06)]">
      {/* Embedded Frame Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FFE4E0] bg-[#FFF7F5] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#D60B15]">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            <ShieldCheck className="h-4 w-4 text-[#F5232D]" aria-hidden="true" />
            <span>{t('Sơ đồ ghế thật Vexere BMS', 'Live Vexere BMS Seat Map')}</span>
          </span>

          <span className="hidden text-[#DDE2E8] sm:inline">|</span>

          <span className="font-semibold text-[#111111]">
            {routeLabel} · {formatDateVi(travelDate)}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#111111] ring-1 ring-[#FFCCC7]">
            <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
            5.0
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={vexereUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F5232D] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#D60B15]"
          >
            <span>{t('Mở toàn màn hình Vexere', 'Open Full Vexere')}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <a
            href={COMPANY_INFO.zaloUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0068FF] px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <span>Zalo {COMPANY_INFO.hotline}</span>
          </a>
        </div>
      </div>

      {/* Live Vexere Embedded Seat Selection & Payment Frame */}
      <div className={`relative w-full bg-white ${heightClass}`}>
        {loading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white/95 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#F5232D]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#111111]">
              {t(
                'Đang tải sơ đồ ghế trống thực tế từ Vexere BMS...',
                'Loading real-time seat map from Vexere BMS...',
              )}
            </p>
            <p className="max-w-sm px-4 text-xs text-[#637280]">
              {t(
                'Nếu trình duyệt chậm hoặc cần thanh toán qua ứng dụng ngân hàng, bạn có thể bấm nút "Mở toàn màn hình Vexere" ở góc trên bên phải.',
                'If loading is slow or bank payment requires a full window, click "Open Full Vexere" above.',
              )}
            </p>
          </div>
        )}

        <iframe
          key={vexereUrl}
          src={vexereUrl}
          title={`${t('Đặt vé trực tuyến Hải Hà Limousine trên Vexere', 'Hai Ha Limousine Online Booking on Vexere')} — ${routeLabel}`}
          onLoad={() => setLoading(false)}
          allow="payment; clipboard-write"
          referrerPolicy="no-referrer-when-downgrade"
          className="h-full w-full border-0 bg-white"
        />
      </div>

      {/* Helpful footer note for cross-origin payment fallback */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F4F6] bg-[#FAFAFA] px-4 py-2.5 text-xs text-[#637280] sm:px-5">
        <span>
          {t(
            'Mọi vị trí ghế trống / đã khóa được đồng bộ trực tiếp với hệ thống quản lý nhà xe Hải Hà.',
            'All available / locked seats are synchronized directly with Hai Ha Limousine BMS.',
          )}
        </span>
        <a
          href={vexereUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#D60B15] hover:underline"
        >
          {t('Không thanh toán được trong khung? Bấm mở tab Vexere →', 'Payment issue in frame? Open Vexere tab →')}
        </a>
      </div>
    </div>
  );
}
