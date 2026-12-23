import { useEffect, useId, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useBooking } from '../context/BookingContext';
import { useLanguage } from '../context/LanguageContext';
import { COMPANY_INFO, formatVnd, getTodayIso } from '../data/busData';
import { buildVexereBookingUrl } from '../utils/vexere';
import { DatePickerField } from './DatePickerField';

export function BookingModal() {
  const { bookingDraft, closeBooking } = useBooking();
  const { lang, t } = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [travelDate, setTravelDate] = useState<string>(getTodayIso());

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (bookingDraft) {
      setTravelDate(bookingDraft.travelDate);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [bookingDraft]);

  // Light-dismiss fallback for browsers without native closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const trip = bookingDraft?.trip ?? null;
  const vexereUrl = trip
    ? buildVexereBookingUrl({ direction: trip.direction, travelDate, lang })
    : '';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={closeBooking}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-full max-w-[540px]"
    >
      {trip && (
        <div className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl">
          {/* Header */}
          <div className="tqd-header-bg flex items-start justify-between gap-4 px-6 py-4 text-white">
            <div>
              <p className="text-xs font-medium tracking-wider text-white/85 uppercase">
                {t('Đặt vé trực tuyến · Đồng bộ Vexere BMS', 'Online Booking · Vexere BMS Synced')}
              </p>
              <h1 id={titleId} className="mt-0.5 text-xl font-bold sm:text-2xl">
                {trip.direction === 'qb-dn' ? 'Quảng Bình → Đà Nẵng' : 'Đà Nẵng → Quảng Bình'}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/90">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('Khởi hành', 'Depart')} {trip.departureTime}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('Đón:', 'Pickup:')} {trip.pickupPoint}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={t('Đóng cửa sổ đặt vé', 'Close booking dialog')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Body */}
          <div className="space-y-5 p-6">
            {/* Date Picker + Price Summary */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center">
              <div className="w-full sm:w-56">
                <DatePickerField
                  id="booking-modal-date"
                  label={t('Ngày khởi hành', 'Departure date')}
                  compact
                  align="left"
                  value={travelDate}
                  minDate={getTodayIso()}
                  onChange={setTravelDate}
                />
              </div>
              <div className="sm:text-right">
                <span className="block text-xs text-[#637280]">{trip.vehicle}</span>
                <span className="text-2xl font-bold text-[#F5232D] tabular-nums">
                  {formatVnd(trip.price)}
                </span>
              </div>
            </div>

            {/* Vexere Verified Trust Badges */}
            <div className="rounded-xl border border-[#FFE4E0] bg-[#FFF7F5] p-4 text-xs text-[#111111]">
              <div className="flex flex-wrap items-center gap-2 font-semibold text-[#D60B15]">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[#D60B15] ring-1 ring-[#FFCCC7]">
                  <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                  5.0 Vexere
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-4 w-4 text-[#F5232D]" aria-hidden="true" />
                  {t('Đồng bộ sơ đồ 24 cabin thực tế theo thời gian thực', 'Real-time 24-cabin availability sync')}
                </span>
              </div>
              <ul className="mt-2.5 grid grid-cols-1 gap-1.5 text-[#4A4A4A] sm:grid-cols-2">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>{t('Chắc chắn có chỗ, không trùng ghế', 'Guaranteed seat, zero double-booking')}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>{t('Xác nhận tức thì · Không cần trả trước', 'Instant confirmation · Pay later available')}</span>
                </li>
              </ul>
            </div>

            {/* Booking Channels */}
            <div className="space-y-3">
              {/* Primary CTA: Official Vexere pre-filtered to Hải Hà (53821) + selected date */}
              <a
                href={vexereUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F5232D] px-6 py-3 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(245,35,45,0.3)] transition-colors hover:bg-[#D60B15]"
              >
                <span>
                  {t('Chọn ghế thật & Đặt vé trên Vexere', 'Pick Live Cabin & Book on Vexere')}
                </span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>

              {/* Secondary CTA: Zalo 0905.619.619 */}
              <a
                href={COMPANY_INFO.zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#0068FF] px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-[10px] font-extrabold text-[#0068FF]">
                  Zalo
                </span>
                <span>
                  {t('Đặt vé nhanh qua Zalo', 'Quick Book via Zalo')} ({COMPANY_INFO.hotline})
                </span>
              </a>

              {/* Tertiary CTA: Direct Call */}
              <a
                href={`tel:${COMPANY_INFO.hotlineRaw}`}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#DDE2E8] bg-white px-6 py-2.5 text-sm font-medium text-[#111111] transition-colors hover:bg-[#F7F7F7]"
              >
                <PhoneCall className="h-4 w-4 text-[#D60B15]" aria-hidden="true" />
                <span>
                  {t('Gọi tổng đài đặt vé trực tiếp:', 'Call Booking Hotline:')}{' '}
                  <strong className="tabular-nums">{COMPANY_INFO.hotline}</strong>
                </span>
              </a>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
