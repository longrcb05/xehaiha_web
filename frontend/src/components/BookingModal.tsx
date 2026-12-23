import { useEffect, useId, useRef, useState } from 'react';
import { Clock, MapPin, PhoneCall, X } from 'lucide-react';
import { useBooking } from '../context/BookingContext';
import { useLanguage } from '../context/LanguageContext';
import { COMPANY_INFO, formatVnd, getTodayIso } from '../data/busData';
import { DatePickerField } from './DatePickerField';
import { VexereBookingFrame } from './VexereBookingFrame';

export function BookingModal() {
  const { bookingDraft, closeBooking } = useBooking();
  const { t } = useLanguage();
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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={closeBooking}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-full"
    >
      {trip && (
        <div className="relative flex max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl">
          {/* Header */}
          <div className="tqd-header-bg flex items-start justify-between gap-4 px-5 py-3.5 text-white sm:px-6">
            <div>
              <p className="text-[11px] font-medium tracking-wider text-white/85 uppercase">
                {t('Chọn ghế trực tiếp & Thanh toán qua Vexere', 'Pick Live Seats & Checkout via Vexere')}
              </p>
              <h1 id={titleId} className="mt-0.5 text-lg font-bold sm:text-xl">
                {trip.direction === 'qb-dn' ? 'Quảng Bình → Đà Nẵng' : 'Đà Nẵng → Quảng Bình'}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/90">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {trip.departureTime} · {formatVnd(trip.price)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {trip.pickupPoint}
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

          {/* Quick Date & Direct Hotline Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3 sm:px-6">
            <div className="w-full sm:w-56">
              <DatePickerField
                id="booking-modal-date"
                label=""
                compact
                align="left"
                value={travelDate}
                minDate={getTodayIso()}
                onChange={setTravelDate}
              />
            </div>

            <a
              href={`tel:${COMPANY_INFO.hotlineRaw}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDE2E8] bg-white px-4 py-2 text-xs font-semibold text-[#111111] hover:bg-[#FFF7F5] hover:text-[#D60B15]"
            >
              <PhoneCall className="h-3.5 w-3.5 text-[#F5232D]" aria-hidden="true" />
              <span>
                {t('Tổng đài:', 'Hotline:')} <span className="tabular-nums">{COMPANY_INFO.hotline}</span>
              </span>
            </a>
          </div>

          {/* Embedded Real-Time Vexere Seat Map & Payment */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4">
            <VexereBookingFrame
              direction={trip.direction}
              travelDate={travelDate}
              heightClass="h-[62dvh] min-h-[460px]"
            />
          </div>
        </div>
      )}
    </dialog>
  );
}
