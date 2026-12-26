import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Headphones,
  MapPin,
  PhoneCall,
  Printer,
  QrCode,
  Ticket,
  X,
} from 'lucide-react';
import { useBooking } from '../context/BookingContext';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../services/api';
import { DatePickerField } from './DatePickerField';
import { TicketReceiptCard } from './TicketReceiptCard';
import {
  addDaysIso,
  COMPANY_INFO,
  formatDateVi,
  formatVnd,
  getTodayIso,
  isTripDeparted,
  LOWER_DECK_CABINS,
  UPPER_DECK_CABINS,
} from '../data/busData';
import {
  buildTransferMemo,
  buildVietQrQuickLink,
  getBankDisplayName,
} from '../utils/vietqr';
import { printTicketReceipt } from '../utils/printTemplates';
import type { BookingTicket } from '../types';

type Step = 1 | 2 | 3 | 4;

interface PassengerErrors {
  name?: string;
  phone?: string;
}

const MAX_CABINS_PER_BOOKING = 6;
const HOLD_SECONDS = 10 * 60; // Strict 10-minute temporary hold for VietQR payment

export function BookingModal() {
  const {
    bookingDraft,
    settings,
    closeBooking,
    getOccupiedCabins,
    fetchTripOccupiedCabins,
    createBooking,
    requestPaymentSupport,
    abandonUnpaidBooking,
  } = useBooking();
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [step, setStep] = useState<Step>(1);
  const [travelDate, setTravelDate] = useState<string>(getTodayIso());
  const [occupiedCabins, setOccupiedCabins] = useState<Set<string>>(new Set());
  const [selectedCabins, setSelectedCabins] = useState<string[]>([]);
  const [cabinError, setCabinError] = useState<string>('');

  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [passengerNote, setPassengerNote] = useState('');
  const [passengerErrors, setPassengerErrors] = useState<PassengerErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [confirmedTicket, setConfirmedTicket] = useState<BookingTicket | null>(null);
  const [showPaymentSupport, setShowPaymentSupport] = useState(false);
  const [supportNotified, setSupportNotified] = useState(false);
  const [holdExpired, setHoldExpired] = useState(false);
  const [holdRemainingSec, setHoldRemainingSec] = useState<number>(HOLD_SECONDS);
  const [copiedField, setCopiedField] = useState<string>('');
  const releasedCodesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (bookingDraft) {
      setStep(1);
      setTravelDate(bookingDraft.travelDate);
      setOccupiedCabins(getOccupiedCabins(bookingDraft.trip.id, bookingDraft.travelDate));
      setSelectedCabins([]);
      setCabinError('');
      setPassengerName('');
      setPassengerPhone('');
      setPassengerNote('');
      setPassengerErrors({});
      setIsSubmitting(false);
      setSubmitError('');
      setConfirmedTicket(null);
      setShowPaymentSupport(false);
      setSupportNotified(false);
      setHoldExpired(false);
      setHoldRemainingSec(HOLD_SECONDS);
      setCopiedField('');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [bookingDraft]); // eslint-disable-line react-hooks/exhaustive-deps

  // Countdown timer + automatic payment status polling every 3s during Step 3 (VietQR Payment)
  useEffect(() => {
    if (step !== 3 || !confirmedTicket) return;

    const computeRemaining = () => {
      if (confirmedTicket.holdExpiresAt) {
        const diffSec = Math.ceil((Date.parse(confirmedTicket.holdExpiresAt) - Date.now()) / 1000);
        return Math.max(0, diffSec);
      }
      return HOLD_SECONDS;
    };

    setHoldExpired(false);
    setHoldRemainingSec(computeRemaining());

    let stopped = false;

    const handleExpireNow = () => {
      if (stopped) return;
      stopped = true;
      setHoldExpired(true);
      setHoldRemainingSec(0);
      if (
        confirmedTicket.paymentStatus !== 'paid' &&
        !releasedCodesRef.current.has(confirmedTicket.ticketCode)
      ) {
        releasedCodesRef.current.add(confirmedTicket.ticketCode);
        void abandonUnpaidBooking(confirmedTicket.ticketCode);
      }
    };

    const countdownId = window.setInterval(() => {
      setHoldRemainingSec((prev) => {
        if (prev <= 1) {
          handleExpireNow();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const pollPayment = async () => {
      try {
        const res = await api.getBookingPaymentStatus(confirmedTicket.ticketCode);
        if (stopped) return;
        if (res.status === 'confirmed' && res.paymentStatus === 'paid') {
          stopped = true;
          setConfirmedTicket((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'confirmed',
                  paymentMethod: 'vietqr',
                  paymentStatus: 'paid',
                  holdExpiresAt: undefined,
                  paidAt: res.paidAt ?? new Date().toISOString(),
                  transactionRef: res.transactionRef ?? undefined,
                }
              : prev,
          );
          setStep(4);
        } else if (res.status === 'expired' || res.status === 'cancelled') {
          handleExpireNow();
        }
      } catch {
        // Ignore transient polling errors
      }
    };

    const pollId = window.setInterval(() => {
      void pollPayment();
    }, 3000);

    // STRICT: If user closes or refreshes browser tab while unpaid on Step 3, ALWAYS release seat via beacon
    const onPageHide = () => {
      if (
        confirmedTicket.paymentStatus !== 'paid' &&
        !releasedCodesRef.current.has(confirmedTicket.ticketCode)
      ) {
        releasedCodesRef.current.add(confirmedTicket.ticketCode);
        api.abandonUnpaidBookingBeacon(confirmedTicket.ticketCode);
      }
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      stopped = true;
      window.clearInterval(countdownId);
      window.clearInterval(pollId);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [step, confirmedTicket?.ticketCode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch live cabin availability from Backend whenever trip or date changes
  useEffect(() => {
    if (!bookingDraft) return;
    let cancelled = false;
    fetchTripOccupiedCabins(bookingDraft.trip.id, travelDate).then((liveOccupied) => {
      if (cancelled) return;
      setOccupiedCabins(liveOccupied);
      setSelectedCabins((prev) => prev.filter((c) => !liveOccupied.has(c)));
    });
    return () => {
      cancelled = true;
    };
  }, [bookingDraft, travelDate, fetchTripOccupiedCabins]);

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
  const segment = bookingDraft?.segment;
  const effectiveUnitPrice = segment?.price ?? trip?.price ?? 350000;
  const effectiveRouteLabel =
    segment?.routeLabel ||
    (trip?.direction === 'qb-dn' ? 'Quảng Bình → Đà Nẵng' : 'Đà Nẵng → Quảng Bình');
  const effectivePickup = segment?.origin || trip?.pickupPoint || '';
  const effectiveDropoff = segment?.destination || trip?.dropoffPoint || '';
  const effectiveDepartureTime = segment?.departureTime || trip?.departureTime || '';
  const isSelectedDateDeparted = Boolean(
    trip && effectiveDepartureTime && isTripDeparted(travelDate, effectiveDepartureTime),
  );
  const tomorrowIso = addDaysIso(getTodayIso(), 1);

  const handleDateChange = (nextDate: string) => {
    setTravelDate(nextDate);
    setCabinError('');
    if (!trip) return;
    const nextOccupied = getOccupiedCabins(trip.id, nextDate);
    setOccupiedCabins(nextOccupied);
    setSelectedCabins((prev) => prev.filter((c) => !nextOccupied.has(c)));
  };

  const toggleCabin = (cabinCode: string) => {
    if (occupiedCabins.has(cabinCode) || isSelectedDateDeparted) return;
    setCabinError('');
    setSelectedCabins((prev) => {
      if (prev.includes(cabinCode)) return prev.filter((c) => c !== cabinCode);
      if (prev.length >= MAX_CABINS_PER_BOOKING) {
        setCabinError(
          t(
            `Mỗi lượt đặt tối đa ${MAX_CABINS_PER_BOOKING} cabin.`,
            `Maximum ${MAX_CABINS_PER_BOOKING} cabins per booking.`,
          ),
        );
        return prev;
      }
      return [...prev, cabinCode];
    });
  };

  const goToPassengerStep = () => {
    if (selectedCabins.length === 0) {
      setCabinError(
        t('Vui lòng chọn ít nhất 1 cabin trống để tiếp tục.', 'Please select at least 1 cabin.'),
      );
      return;
    }
    setStep(2);
  };

  const validatePassengerField = (field: keyof PassengerErrors, value: string) => {
    const trimmed = value.trim();
    if (field === 'name' && trimmed.length < 2) {
      return t('Vui lòng nhập họ và tên hành khách.', 'Please enter passenger full name.');
    }
    if (field === 'phone') {
      const digits = trimmed.replace(/[\s.-]/g, '');
      if (!/^0\d{9,10}$/.test(digits)) {
        return t(
          'Số điện thoại chưa đúng định dạng (10–11 chữ số, bắt đầu bằng 0).',
          'Invalid phone number (10–11 digits starting with 0).',
        );
      }
    }
    return undefined;
  };

  // Step 2 -> Step 3: Reserve cabins on Backend immediately, then show VietQR QuickLink payment
  const handleProceedToPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!trip || isSubmitting) return;

    const nextErrors: PassengerErrors = {
      name: validatePassengerField('name', passengerName),
      phone: validatePassengerField('phone', passengerPhone),
    };
    setPassengerErrors(nextErrors);
    setSubmitError('');

    if (nextErrors.name || nextErrors.phone) {
      const firstId = nextErrors.name ? 'booking-name' : 'booking-phone';
      document.getElementById(firstId)?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const ticket = await createBooking({
        trip,
        travelDate,
        cabins: selectedCabins,
        passengerName,
        passengerPhone,
        passengerNote,
        origin: segment?.origin,
        destination: segment?.destination,
        routeLabel: effectiveRouteLabel,
        unitPrice: effectiveUnitPrice,
      });
      setConfirmedTicket(ticket);
      setStep(3);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : t('Không thể tạo đơn đặt vé lúc này. Vui lòng thử lại.', 'Unable to book right now.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Read-only support alert: NEVER marks paid, NEVER extends hold, NEVER prevents exit release
  const handleRequestPaymentSupport = async () => {
    setShowPaymentSupport((prev) => !prev);
    if (!confirmedTicket || supportNotified) return;
    setSupportNotified(true);
    try {
      await requestPaymentSupport(confirmedTicket.ticketCode);
    } catch {
      // Non-blocking
    }
  };

  const handleOpenZaloSupport = async () => {
    if (!confirmedTicket) return;
    const summary = `Hỗ trợ đối soát thanh toán VietQR — Mã giữ chỗ: ${confirmedTicket.ticketCode} | Khách: ${confirmedTicket.passengerName} (${confirmedTicket.passengerPhone}) | Số tiền: ${formatVnd(confirmedTicket.totalPrice)} | Tuyến: ${confirmedTicket.routeLabel}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedField('zalo-support');
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === 'zalo-support' ? '' : prev));
      }, 2500);
    } catch {
      // ignore
    }
  };

  // STRICT: ALWAYS release any unpaid hold whenever user exits Step 3
  const releaseUnpaidIfNeeded = async () => {
    if (
      step === 3 &&
      confirmedTicket &&
      confirmedTicket.paymentStatus !== 'paid' &&
      !releasedCodesRef.current.has(confirmedTicket.ticketCode)
    ) {
      releasedCodesRef.current.add(confirmedTicket.ticketCode);
      await abandonUnpaidBooking(confirmedTicket.ticketCode);
    }
  };

  const handleDialogClose = () => {
    void releaseUnpaidIfNeeded().finally(() => {
      closeBooking();
    });
  };

  const handleCancelAndReselect = async () => {
    await releaseUnpaidIfNeeded();
    setConfirmedTicket(null);
    setShowPaymentSupport(false);
    setSupportNotified(false);
    setHoldExpired(false);
    setStep(1);
    if (trip) {
      const liveOccupied = await fetchTripOccupiedCabins(trip.id, travelDate);
      setOccupiedCabins(liveOccupied);
    }
  };

  const handleCopyText = async (fieldKey: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldKey);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === fieldKey ? '' : prev));
      }, 2000);
    } catch {
      // Ignore if clipboard unavailable
    }
  };

  const handleGoToLookup = () => {
    window.open(settings.ticketLookupUrl || COMPANY_INFO.ticketLookupUrl, '_blank', 'noopener,noreferrer');
    dialogRef.current?.close();
  };

  const transferMemo = confirmedTicket
    ? buildTransferMemo(confirmedTicket.ticketCode, confirmedTicket.passengerPhone)
    : '';

  const vietQrImageUrl = confirmedTicket
    ? buildVietQrQuickLink({
        bankId: settings.vietQrBankId || 'MB',
        accountNo: settings.vietQrAccountNo || '0777887777',
        accountName: settings.vietQrAccountName || 'NGUYEN NHAT HAI',
        amount: confirmedTicket.totalPrice,
        addInfo: transferMemo,
        template: settings.vietQrTemplate || 'compact2',
      })
    : '';

  const holdMin = String(Math.floor(holdRemainingSec / 60)).padStart(2, '0');
  const holdSec = String(holdRemainingSec % 60).padStart(2, '0');

  const renderDeck = (label: string, cabins: string[]) => (
    <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
      <div className="mb-3 flex items-center justify-between border-b border-gray-200 pb-2">
        <span className="text-xs font-extrabold text-[#1c1917] uppercase">{label}</span>
        <span className="text-[11px] font-semibold text-gray-500">12 cabin</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {cabins.map((code) => {
          const isOccupied = occupiedCabins.has(code);
          const isSelected = selectedCabins.includes(code);
          return (
            <button
              key={code}
              type="button"
              disabled={isOccupied}
              aria-pressed={isSelected}
              aria-label={`Cabin ${code} - ${
                isOccupied ? 'Đã đặt' : isSelected ? 'Đang chọn' : 'Còn trống'
              }`}
              onClick={() => toggleCabin(code)}
              className={`flex min-h-11 items-center justify-between rounded-xl border-2 px-3 py-2 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c] ${
                isOccupied
                  ? 'cursor-not-allowed border-gray-200 bg-gray-200/80 text-gray-400 line-through'
                  : isSelected
                    ? 'border-[#b91c1c] bg-[#b91c1c] text-white shadow-sm'
                    : 'border-stone-200 bg-white text-[#1c1917] hover:border-[#b91c1c] hover:bg-red-50/60'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <BedDouble
                  className={`h-4 w-4 ${
                    isOccupied ? 'text-gray-400' : isSelected ? 'text-white' : 'text-[#b91c1c]'
                  }`}
                  aria-hidden="true"
                />
                <span className="tabular-nums">{code}</span>
              </span>
              {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-full"
    >
      {trip && (
        <div className="relative flex max-h-[92dvh] flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="tl-navy-gradient flex items-start justify-between gap-4 px-6 py-4 text-white">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-[#f3b8b8] uppercase">
                {t('Đặt vé & Thanh toán VietQR', 'Online Booking & VietQR')} · {trip.vehicle}
              </p>
              <h1 id={titleId} className="mt-0.5 text-xl font-extrabold sm:text-2xl">
                {effectiveRouteLabel}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-300">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#fbbf24]" aria-hidden="true" />
                  {t('Khởi hành', 'Depart')} {effectiveDepartureTime} ·{' '}
                  <strong className="text-[#fbbf24]">{formatVnd(effectiveUnitPrice)}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#f3b8b8]" aria-hidden="true" />
                  {t('Đón:', 'Pickup:')} {effectivePickup}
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

          {/* Online Booking Paused Mode */}
          {!settings.onlineBookingEnabled ? (
            <div className="space-y-5 p-6 text-center sm:p-8">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-[#d97706]">
                <AlertTriangle className="h-8 w-8" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#1c1917]">
                  {t('Tạm Ngưng Đặt Vé Online', 'Online Booking Temporarily Paused')}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-600">
                  {settings.onlineBookingNotice}
                </p>
              </div>

              <div className="mx-auto flex max-w-sm flex-col items-center gap-2.5">
                <a
                  href={`tel:${COMPANY_INFO.hotlineRaw}`}
                  className="tl-btn-sky inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold text-white"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {t('Gọi đặt vé:', 'Call to book:')} {COMPANY_INFO.hotline}
                  </span>
                </a>
                <p className="text-[11px] text-gray-500">
                  {t(
                    'Lưu ý: Đặt vé chỉ tiếp nhận qua số 0905.619.619. Kênh Zalo chỉ tiếp nhận phản ánh & CSKH.',
                    'Note: Phone bookings are accepted only via 0905.619.619. Zalo is for feedback & customer care only.',
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="text-xs font-bold text-gray-500 hover:text-[#1c1917] hover:underline"
              >
                {t('Đóng cửa sổ', 'Close')}
              </button>
            </div>
          ) : (
            <>
              {/* 4-Step Progress Stepper */}
              <nav
                aria-label={t('Tiến trình đặt vé', 'Booking progress')}
                className="border-b border-stone-200 bg-stone-50 px-4 py-2.5 sm:px-6"
              >
                <ol className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  {[
                    { num: 1 as Step, label: t('1. Chọn Cabin', '1. Cabins') },
                    { num: 2 as Step, label: t('2. Thông Tin', '2. Details') },
                    { num: 3 as Step, label: t('3. Thanh Toán QR', '3. VietQR Pay') },
                    { num: 4 as Step, label: t('4. Hoàn Tất', '4. E-Ticket') },
                  ].map((item) => {
                    const isActive = step === item.num;
                    const isDone = step > item.num;
                    return (
                      <li
                        key={item.num}
                        aria-current={isActive ? 'step' : undefined}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-1 ${
                          isActive
                            ? 'bg-[#b91c1c] text-white shadow-xs'
                            : isDone
                              ? 'text-emerald-700'
                              : 'text-gray-500'
                        }`}
                      >
                        {isDone && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        <span>{item.label}</span>
                      </li>
                    );
                  })}
                </ol>
              </nav>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6">
                {/* STEP 1: CHỌN CABIN */}
                {step === 1 && (
                  <div className="space-y-5">
                    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-gray-100 bg-gray-50/80 p-4 sm:flex-row sm:items-center">
                      <div className="w-full sm:w-56">
                        <DatePickerField
                          id="booking-modal-date"
                          label={t('Ngày khởi hành', 'Departure date')}
                          compact
                          value={travelDate}
                          minDate={getTodayIso()}
                          onChange={handleDateChange}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-gray-700">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-4 w-4 rounded border-2 border-stone-300 bg-white" />
                          {t('Còn trống', 'Available')}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-4 w-4 rounded bg-[#b91c1c]" />
                          {t('Đang chọn', 'Selected')}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-4 w-4 rounded bg-gray-300" />
                          {t('Đã đặt', 'Booked')}
                        </span>
                      </div>
                    </div>

                    {isSelectedDateDeparted ? (
                      <div
                        role="alert"
                        className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center"
                      >
                        <Clock className="mx-auto mb-2 h-8 w-8 text-[#d97706]" aria-hidden="true" />
                        <p className="text-sm font-extrabold text-[#1c1917]">
                          {t(
                            `Chuyến ${effectiveDepartureTime} ngày ${formatDateVi(travelDate)} đã quá giờ khởi hành`,
                            `The ${effectiveDepartureTime} trip on ${formatDateVi(travelDate)} has already departed`,
                          )}
                        </p>
                        <p className="mt-1 text-xs text-stone-600">
                          {t(
                            'Vui lòng chọn ngày mai hoặc chuyến chạy sau để tránh đặt nhầm vé.',
                            'Please select tomorrow or a later departure time.',
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDateChange(tomorrowIso)}
                          className="tl-btn-sky mt-3.5 inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-xs font-extrabold text-white"
                        >
                          <span>
                            {t(
                              `Chuyển sang ngày mai (${formatDateVi(tomorrowIso)})`,
                              `Switch to tomorrow (${formatDateVi(tomorrowIso)})`,
                            )}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {renderDeck(t('Tầng dưới (A1–A12)', 'Lower Deck (A1–A12)'), LOWER_DECK_CABINS)}
                        {renderDeck(t('Tầng trên (B1–B12)', 'Upper Deck (B1–B12)'), UPPER_DECK_CABINS)}
                      </div>
                    )}

                    {cabinError && (
                      <p
                        role="alert"
                        className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700"
                      >
                        {cabinError}
                      </p>
                    )}
                  </div>
                )}

                {/* STEP 2: THÔNG TIN HÀNH KHÁCH */}
                {step === 2 && (
                  <form
                    id="passenger-booking-form"
                    onSubmit={handleProceedToPayment}
                    noValidate
                    className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                  >
                    <div className="space-y-4 lg:col-span-7">
                      <div>
                        <label
                          htmlFor="booking-name"
                          className="mb-1.5 block text-sm font-bold text-[#1c1917]"
                        >
                          {t('Họ và tên hành khách', 'Passenger full name')}{' '}
                          <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id="booking-name"
                          name="passengerName"
                          type="text"
                          required
                          autoComplete="name"
                          enterKeyHint="next"
                          placeholder="VD: Nguyễn Văn An"
                          value={passengerName}
                          aria-invalid={Boolean(passengerErrors.name)}
                          aria-describedby={passengerErrors.name ? 'booking-name-err' : undefined}
                          onBlur={() =>
                            setPassengerErrors((prev) => ({
                              ...prev,
                              name: validatePassengerField('name', passengerName),
                            }))
                          }
                          onChange={(e) => {
                            setPassengerName(e.target.value);
                            if (passengerErrors.name) {
                              setPassengerErrors((prev) => ({ ...prev, name: undefined }));
                            }
                          }}
                          className={`h-11 w-full rounded-xl border px-4 text-sm text-[#1c1917] focus:ring-2 focus:outline-none ${
                            passengerErrors.name
                              ? 'border-rose-400 focus:ring-rose-200'
                              : 'border-gray-200 focus:border-[#b91c1c] focus:ring-[#b91c1c]/20'
                          }`}
                        />
                        {passengerErrors.name && (
                          <p id="booking-name-err" className="mt-1 text-xs font-medium text-rose-600">
                            {passengerErrors.name}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="booking-phone"
                          className="mb-1.5 block text-sm font-bold text-[#1c1917]"
                        >
                          {t('Số điện thoại liên hệ', 'Contact phone')}{' '}
                          <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id="booking-phone"
                          name="passengerPhone"
                          type="tel"
                          inputMode="tel"
                          required
                          autoComplete="tel"
                          enterKeyHint="next"
                          placeholder="VD: 0905.619.619"
                          value={passengerPhone}
                          aria-invalid={Boolean(passengerErrors.phone)}
                          aria-describedby={passengerErrors.phone ? 'booking-phone-err' : undefined}
                          onBlur={() =>
                            setPassengerErrors((prev) => ({
                              ...prev,
                              phone: validatePassengerField('phone', passengerPhone),
                            }))
                          }
                          onChange={(e) => {
                            setPassengerPhone(e.target.value);
                            if (passengerErrors.phone) {
                              setPassengerErrors((prev) => ({ ...prev, phone: undefined }));
                            }
                          }}
                          className={`h-11 w-full rounded-xl border px-4 text-sm text-[#1c1917] focus:ring-2 focus:outline-none ${
                            passengerErrors.phone
                              ? 'border-rose-400 focus:ring-rose-200'
                              : 'border-gray-200 focus:border-[#b91c1c] focus:ring-[#b91c1c]/20'
                          }`}
                        />
                        {passengerErrors.phone && (
                          <p id="booking-phone-err" className="mt-1 text-xs font-medium text-rose-600">
                            {passengerErrors.phone}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="booking-note"
                          className="mb-1.5 block text-sm font-bold text-[#1c1917]"
                        >
                          {t('Ghi chú điểm đón / trung chuyển TP. Đồng Hới', 'Pickup / Dong Hoi shuttle note (optional)')}
                        </label>
                        <textarea
                          id="booking-note"
                          name="passengerNote"
                          rows={3}
                          placeholder={t(
                            'VD: Cần xe trung chuyển đón tại nội thành TP. Đồng Hới...',
                            'e.g. Dong Hoi city shuttle address or luggage note...',
                          )}
                          value={passengerNote}
                          onChange={(e) => setPassengerNote(e.target.value)}
                          className="w-full resize-y rounded-xl border border-gray-200 p-3 text-sm text-[#1c1917] focus:border-[#b91c1c] focus:ring-2 focus:ring-[#b91c1c]/20 focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-2.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs font-semibold text-[#1c1917]">
                        <QrCode className="h-4 w-4 shrink-0 text-[#b91c1c]" aria-hidden="true" />
                        <span>
                          {t(
                            'Bước tiếp theo: Quét mã VietQR 24/7 tự động điền số tiền & nội dung chuyển khoản.',
                            'Next step: Scan VietQR 24/7 with pre-filled amount and reference code.',
                          )}
                        </span>
                      </div>

                      {submitError && (
                        <p
                          role="alert"
                          className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700"
                        >
                          {submitError}
                        </p>
                      )}
                    </div>

                    {/* Summary Box */}
                    <div className="rounded-2xl border border-stone-200 bg-stone-50 p-5 text-sm lg:col-span-5">
                      <h2 className="mb-3 flex items-center gap-2 font-extrabold text-[#1c1917] uppercase">
                        <Ticket className="h-4 w-4 text-[#b91c1c]" aria-hidden="true" />
                        {t('Chi tiết vé đặt', 'Booking Summary')}
                      </h2>
                      <dl className="space-y-2.5">
                        <div className="flex justify-between gap-2">
                          <dt className="text-gray-500">{t('Tuyến:', 'Route:')}</dt>
                          <dd className="font-bold text-[#1c1917]">{effectiveRouteLabel}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-gray-500">{t('Ngày đi:', 'Date:')}</dt>
                          <dd className="font-bold text-[#1c1917]">{formatDateVi(travelDate)}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-gray-500">{t('Giờ chạy:', 'Time:')}</dt>
                          <dd className="font-bold text-[#1c1917] tabular-nums">
                            {effectiveDepartureTime}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-gray-500">{t('Điểm đón:', 'Pickup:')}</dt>
                          <dd className="text-right font-semibold text-gray-800">{effectivePickup}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-gray-500">{t('Điểm trả:', 'Drop-off:')}</dt>
                          <dd className="text-right font-semibold text-gray-800">{effectiveDropoff}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-gray-500">{t('Cabin chọn:', 'Cabins:')}</dt>
                          <dd className="font-extrabold text-[#b91c1c]">
                            {[...selectedCabins].sort().join(', ')}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2 border-t border-stone-200 pt-3 text-base">
                          <dt className="font-bold text-[#1c1917]">{t('Tổng tiền:', 'Total:')}</dt>
                          <dd className="font-black text-[#d97706] tabular-nums">
                            {formatVnd(selectedCabins.length * effectiveUnitPrice)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </form>
                )}

                {/* STEP 3: THANH TOÁN VIETQR QUICKLINK */}
                {step === 3 && confirmedTicket && (
                  holdExpired ? (
                    <div className="mx-auto max-w-md space-y-4 py-6 text-center">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-[#d97706]">
                        <Clock className="h-7 w-7" aria-hidden="true" />
                      </div>
                      <h2 className="text-xl font-extrabold text-[#1c1917]">
                        {t('Hết Thời Gian Giữ Chỗ (10 Phút)', 'Seat Hold Expired (10 Minutes)')}
                      </h2>
                      <p className="text-sm leading-relaxed text-gray-600">
                        {t(
                          'Hệ thống chưa nhận được tiền chuyển khoản nên đã tự động hủy phiên giữ chỗ và giải phóng lại cabin để tránh khóa ghế ảo. Vui lòng chọn lại cabin nếu bạn muốn tiếp tục đặt vé.',
                          'Payment was not received within 10 minutes, so your temporary seat hold has been automatically released. Please reselect cabins to book again.',
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleCancelAndReselect()}
                        className="tl-btn-sky inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-extrabold text-white"
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>{t('Chọn lại cabin', 'Select Cabins Again')}</span>
                      </button>
                    </div>
                  ) : (
                  <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    {/* Left: Official VietQR QuickLink Image */}
                    <div className="flex flex-col items-center rounded-2xl border border-stone-200 bg-stone-50/70 p-5 text-center lg:col-span-6">
                      <div className="mb-3 flex items-center gap-2 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-extrabold text-amber-900">
                        <Clock className="h-3.5 w-3.5 text-[#d97706]" aria-hidden="true" />
                        <span className="tabular-nums">
                          {t('Giữ chỗ trong', 'Hold expires in')} {holdMin}:{holdSec}
                        </span>
                      </div>

                      <div className="w-full max-w-[300px] overflow-hidden rounded-2xl border border-stone-200 bg-white p-2 shadow-sm">
                        <img
                          src={vietQrImageUrl}
                          alt={`Mã thanh toán VietQR cho vé ${confirmedTicket.ticketCode}`}
                          className="h-auto w-full rounded-xl object-contain"
                        />
                      </div>

                      <p className="mt-3 text-xs font-medium text-gray-600">
                        {t(
                          'Mở App Ngân hàng hoặc MoMo / ZaloPay và quét mã VietQR trên — số tiền & nội dung chuyển khoản đã được điền tự động.',
                          'Open your banking app and scan the VietQR code above — amount and transfer memo are pre-filled.',
                        )}
                      </p>

                      <a
                        href={vietQrImageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={`VietQR-${confirmedTicket.ticketCode}.png`}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#991b1b] hover:bg-red-50"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('Mở / Lưu ảnh mã QR', 'Open / Save QR Image')}</span>
                      </a>
                    </div>

                    {/* Right: Bank Transfer Details with 1-Click Copy */}
                    <div className="space-y-4 lg:col-span-6">
                      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-3">
                          <div>
                            <span className="text-[11px] font-bold text-gray-400 uppercase">
                              {t('Mã giữ chỗ tạm thời', 'Reserved Ticket Code')}
                            </span>
                            <p className="text-lg font-black text-[#1c1917] tabular-nums">
                              {confirmedTicket.ticketCode}
                            </p>
                          </div>
                          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-extrabold text-[#991b1b]">
                            {confirmedTicket.cabins.join(', ')}
                          </span>
                        </div>

                        <dl className="space-y-3 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <dt className="text-xs text-gray-500">{t('Ngân hàng', 'Bank')}</dt>
                              <dd className="font-bold text-[#1c1917]">
                                {getBankDisplayName(settings.vietQrBankId)}
                              </dd>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <dt className="text-xs text-gray-500">
                                {t('Số tài khoản', 'Account Number')}
                              </dt>
                              <dd className="font-extrabold text-[#1c1917] tabular-nums">
                                {settings.vietQrAccountNo}
                              </dd>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText('acc', settings.vietQrAccountNo)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-[#991b1b] hover:bg-red-100"
                            >
                              {copiedField === 'acc' ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>{copiedField === 'acc' ? t('Đã copy', 'Copied') : 'Copy'}</span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <dt className="text-xs text-gray-500">
                                {t('Chủ tài khoản', 'Account Holder')}
                              </dt>
                              <dd className="font-bold text-[#1c1917]">
                                {settings.vietQrAccountName}
                              </dd>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/80 p-3">
                            <div>
                              <dt className="text-xs font-semibold text-amber-800">
                                {t('Số tiền thanh toán', 'Transfer Amount')}
                              </dt>
                              <dd className="text-xl font-black text-[#d97706] tabular-nums">
                                {formatVnd(confirmedTicket.totalPrice)}
                              </dd>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText('amount', String(confirmedTicket.totalPrice))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#d97706] shadow-xs hover:bg-amber-100"
                            >
                              {copiedField === 'amount' ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {copiedField === 'amount' ? t('Đã copy', 'Copied') : 'Copy'}
                              </span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200/70 bg-red-50/50 p-3">
                            <div className="min-w-0">
                              <dt className="text-xs font-semibold text-[#991b1b]">
                                {t('Nội dung chuyển khoản (Bắt buộc)', 'Transfer Memo (Required)')}
                              </dt>
                              <dd className="truncate font-mono text-sm font-extrabold text-[#1c1917]">
                                {transferMemo}
                              </dd>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText('memo', transferMemo)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#991b1b] shadow-xs hover:bg-red-50"
                            >
                              {copiedField === 'memo' ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {copiedField === 'memo' ? t('Đã copy', 'Copied') : 'Copy'}
                              </span>
                            </button>
                          </div>
                        </dl>
                      </div>

                      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
                        <span className="relative mt-0.5 flex h-3 w-3 shrink-0">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                        </span>
                        <div>
                          <p className="font-extrabold text-emerald-800">
                            {t(
                              'Đang tự động kiểm tra giao dịch ngân hàng...',
                              'Automatically checking bank transfer...',
                            )}
                          </p>
                          <p className="mt-0.5 text-emerald-700/90">
                            {t(
                              'Ngay khi tiền vào tài khoản MB Bank, hệ thống sẽ tự động nhảy sang xuất vé điện tử mà bạn không cần bấm gì thêm.',
                              'As soon as your payment arrives, this screen will automatically advance to your e-ticket.',
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Expandable Payment Verification Support Panel (Read-Only — Does NOT Confirm Seat) */}
                      {showPaymentSupport && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-[#1c1917]">
                          <p className="font-extrabold text-amber-900">
                            {t(
                              'Hỗ trợ đối soát (chỉ dùng khi tiền đã trừ nhưng chưa nhận vé):',
                              'Payment support (only if your bank was debited without ticket issuance):',
                            )}
                          </p>
                          <p className="mt-1 text-gray-600">
                            {t(
                              'Lưu ý: Vé chỉ được xuất chính thức khi tiền thực tế về tài khoản MB Bank. Nếu bạn thoát màn hình khi chưa thanh toán, ghế sẽ tự động nhả ngay. Khi đã trừ tiền, hãy giữ nguyên màn hình này và gửi ảnh biên lai qua Zalo CSKH hoặc gọi 0905.619.619.',
                              'Note: Tickets are issued strictly after verified MB Bank receipt. Closing this window unpaid releases your seats immediately. If already debited, keep this screen open and contact our desk.',
                            )}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <a
                              href={COMPANY_INFO.zaloUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => void handleOpenZaloSupport()}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0068FF] px-3.5 font-bold text-white hover:opacity-95"
                            >
                              <span>
                                {copiedField === 'zalo-support'
                                  ? t('Đã copy mã — Gửi bill Zalo CSKH', 'Copied — Send via Zalo Care')
                                  : t('Gửi biên lai qua Zalo CSKH', 'Send Receipt via Zalo Care')}
                              </span>
                            </a>
                            <a
                              href={`tel:${COMPANY_INFO.hotlineRaw}`}
                              className="tl-btn-sky inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 font-bold text-white"
                            >
                              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {t('Gọi', 'Call')} {COMPANY_INFO.hotline}
                              </span>
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  )
                )}

                {/* STEP 4: XUẤT PHIẾU ĐẶT CHỖ CHÍNH THỨC */}
                {step === 4 && confirmedTicket && (
                  <div className="mx-auto max-w-xl space-y-5 py-1 text-center">
                    <div className="flex flex-col items-center">
                      <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                        <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                      </div>
                      <h2 className="text-xl font-extrabold text-[#1c1917] sm:text-2xl">
                        {confirmedTicket.paymentStatus === 'paid'
                          ? t('Thanh Toán & Xuất Vé Thành Công!', 'Payment Verified & Ticket Issued!')
                          : t('Đặt Vé Thành Công!', 'Booking Confirmed!')}
                      </h2>
                      <p className="mt-1 text-xs text-gray-500 sm:text-sm">
                        {confirmedTicket.paymentStatus === 'paid'
                          ? t(
                              'Hệ thống đã nhận đủ tiền chuyển khoản VietQR và xuất Phiếu Đặt Chỗ chính thức bên dưới. Vui lòng lưu lại hoặc in vé khi lên xe.',
                              'Your VietQR payment has been verified automatically. Save or print your official booking receipt below.',
                            )
                          : t(
                              'Phiếu đặt chỗ đã được tạo thành công. Vui lòng chụp lại màn hình hoặc in phiếu để xuất trình khi lên xe.',
                              'Your booking receipt is ready. Save or print it to show when boarding.',
                            )}
                      </p>
                    </div>

                    {/* Official Hải Hà Limousine Printable Receipt Card */}
                    <TicketReceiptCard
                      ticket={confirmedTicket}
                      plateNumber={trip.plateNumber}
                      issuerName="Hệ thống Online"
                    />

                    {/* Ticket Actions */}
                    <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          printTicketReceipt({
                            ticket: confirmedTicket,
                            plateNumber: trip.plateNumber,
                            issuerName: 'Hệ thống Online',
                          })
                        }
                        className="tl-btn-sky inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold text-white"
                      >
                        <Printer className="h-4 w-4" aria-hidden="true" />
                        <span>{t('In phiếu đặt chỗ', 'Print Ticket')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText('code', confirmedTicket.ticketCode)}
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-[#991b1b] hover:bg-red-100"
                      >
                        {copiedField === 'code' ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>
                          {copiedField === 'code'
                            ? t('Đã sao chép', 'Copied')
                            : `${t('Copy mã', 'Copy')} ${confirmedTicket.ticketCode}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleGoToLookup}
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 text-sm font-bold text-[#1c1917] hover:bg-gray-50"
                      >
                        <Ticket className="h-4 w-4 text-[#b91c1c]" aria-hidden="true" />
                        <span>{t('Tra cứu (Sbus)', 'Lookup')}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => dialogRef.current?.close()}
                        className="h-11 rounded-xl border border-gray-200 bg-white px-5 text-sm font-bold text-gray-600 hover:bg-gray-50"
                      >
                        {t('Đóng', 'Close')}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Action Bar (Steps 1, 2, and active Step 3 only) */}
              {step !== 4 && !(step === 3 && holdExpired) && (
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 bg-gray-50/80 px-6 py-4">
                  <div>
                    <p className="text-xs font-medium text-gray-500">
                      {selectedCabins.length > 0
                        ? `${t('Đã chọn', 'Selected')} ${selectedCabins.length} cabin: ${[...selectedCabins].sort().join(', ')}`
                        : t('Chưa chọn cabin nào', 'No cabin selected')}
                    </p>
                    <p className="text-xl font-black text-[#d97706] tabular-nums">
                      {formatVnd(
                        confirmedTicket
                          ? confirmedTicket.totalPrice
                          : selectedCabins.length * effectiveUnitPrice,
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {step === 2 && (
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-5 text-sm font-bold text-gray-700 hover:bg-gray-50"
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>{t('Chọn lại', 'Back')}</span>
                      </button>
                    )}

                    {step === 1 && (
                      <button
                        type="button"
                        disabled={isSelectedDateDeparted}
                        onClick={goToPassengerStep}
                        className="tl-btn-sky inline-flex h-11 items-center gap-2 rounded-xl px-7 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span>{t('Tiếp tục', 'Continue')}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}

                    {step === 2 && (
                      <button
                        type="submit"
                        form="passenger-booking-form"
                        disabled={isSubmitting}
                        className="tl-btn-sky inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        <QrCode className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {isSubmitting
                            ? t('Đang tạo mã QR...', 'Creating QR...')
                            : t('Thanh toán VietQR', 'Pay with VietQR')}
                        </span>
                      </button>
                    )}

                    {step === 3 && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCancelAndReselect()}
                          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 text-xs font-bold text-gray-600 transition-colors hover:bg-gray-100 sm:text-sm"
                        >
                          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                          <span>{t('Hủy & Chọn lại', 'Cancel & Reselect')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRequestPaymentSupport()}
                          className="inline-flex h-11 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-5 text-xs font-extrabold text-amber-900 transition-colors hover:bg-amber-100 sm:text-sm"
                        >
                          <Headphones className="h-4 w-4 text-[#d97706]" aria-hidden="true" />
                          <span>
                            {t(
                              'Đã chuyển tiền nhưng chưa nhận vé? Hỗ trợ ngay',
                              'Paid but no ticket yet? Get Support',
                            )}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </dialog>
  );
}
