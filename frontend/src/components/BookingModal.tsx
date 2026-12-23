import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Ticket,
  User,
  X,
} from 'lucide-react';
import { useBooking } from '../context/BookingContext';
import {
  formatDateVi,
  formatVnd,
  getTodayIso,
  LOWER_DECK_CABINS,
  UPPER_DECK_CABINS,
} from '../data/busData';
import type { BookingTicket } from '../types';

type Step = 1 | 2 | 3;

interface PassengerErrors {
  name?: string;
  phone?: string;
}

const MAX_CABINS_PER_BOOKING = 6;

export function BookingModal() {
  const {
    bookingDraft,
    closeBooking,
    getOccupiedCabins,
    fetchTripOccupiedCabins,
    createBooking,
  } = useBooking();
  const navigate = useNavigate();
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
  const [copiedCode, setCopiedCode] = useState(false);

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
      setCopiedCode(false);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [bookingDraft]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const handleDateChange = (nextDate: string) => {
    setTravelDate(nextDate);
    if (!trip) return;
    const nextOccupied = getOccupiedCabins(trip.id, nextDate);
    setOccupiedCabins(nextOccupied);
    setSelectedCabins((prev) => prev.filter((c) => !nextOccupied.has(c)));
  };

  const toggleCabin = (cabinCode: string) => {
    if (occupiedCabins.has(cabinCode)) return;
    setCabinError('');
    setSelectedCabins((prev) => {
      if (prev.includes(cabinCode)) return prev.filter((c) => c !== cabinCode);
      if (prev.length >= MAX_CABINS_PER_BOOKING) {
        setCabinError(`Mỗi lượt đặt tối đa ${MAX_CABINS_PER_BOOKING} cabin.`);
        return prev;
      }
      return [...prev, cabinCode];
    });
  };

  const goToPassengerStep = () => {
    if (selectedCabins.length === 0) {
      setCabinError('Vui lòng chọn ít nhất 1 cabin trống để tiếp tục.');
      return;
    }
    setStep(2);
  };

  const validatePassengerField = (field: keyof PassengerErrors, value: string) => {
    const trimmed = value.trim();
    if (field === 'name' && trimmed.length < 2) {
      return 'Vui lòng nhập họ và tên hành khách.';
    }
    if (field === 'phone') {
      const digits = trimmed.replace(/[\s.-]/g, '');
      if (!/^0\d{9,10}$/.test(digits)) {
        return 'Số điện thoại chưa đúng định dạng (10–11 chữ số, bắt đầu bằng 0).';
      }
    }
    return undefined;
  };

  const handleConfirmBooking = async (e: FormEvent) => {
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
      });
      setConfirmedTicket(ticket);
      setStep(3);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Không thể đặt vé lúc này. Vui lòng thử lại.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!confirmedTicket) return;
    try {
      await navigator.clipboard.writeText(confirmedTicket.ticketCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore if clipboard unavailable
    }
  };

  const handleGoToLookup = () => {
    const code = confirmedTicket?.ticketCode;
    dialogRef.current?.close();
    if (code) navigate(`/tracuu?code=${encodeURIComponent(code)}`);
  };

  const renderDeck = (label: string, cabins: string[]) => (
    <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
      <div className="mb-3 flex items-center justify-between border-b border-[#E5E7EB] pb-2">
        <span className="text-xs font-semibold text-[#111111] uppercase">{label}</span>
        <span className="text-[11px] text-[#637280]">12 cabin</span>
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
              className={`flex min-h-11 items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5232D] ${
                isOccupied
                  ? 'cursor-not-allowed border-[#E5E7EB] bg-[#E5E7EB] text-[#9CA3AF] line-through'
                  : isSelected
                    ? 'border-[#F5232D] bg-[#F5232D] text-white shadow-sm'
                    : 'border-[#DDE2E8] bg-white text-[#111111] hover:border-[#F5232D] hover:bg-[#FFF7F5]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <BedDouble
                  className={`h-4 w-4 ${
                    isOccupied ? 'text-[#9CA3AF]' : isSelected ? 'text-white' : 'text-[#D60B15]'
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
      onClose={closeBooking}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-full"
    >
      {trip && (
        <div className="relative flex max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl">
          {/* Header */}
          <div className="tqd-header-bg flex items-start justify-between gap-4 px-6 py-4 text-white">
            <div>
              <p className="text-xs font-medium tracking-wider text-white/85 uppercase">
                Đặt vé trực tuyến · {trip.vehicle}
              </p>
              <h1 id={titleId} className="mt-0.5 text-xl font-bold sm:text-2xl">
                {trip.direction === 'qb-dn' ? 'Quảng Bình → Đà Nẵng' : 'Đà Nẵng → Quảng Bình'}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/90">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Khởi hành {trip.departureTime}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Đón: {trip.pickupPoint}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Đóng cửa sổ đặt vé"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Stepper */}
          <nav aria-label="Tiến trình đặt vé" className="border-b border-[#E5E7EB] bg-[#FFF7F5] px-6 py-2.5">
            <ol className="flex items-center justify-between gap-2 text-xs font-semibold sm:text-sm">
              {[
                { num: 1 as Step, label: '1. Chọn Cabin' },
                { num: 2 as Step, label: '2. Thông Tin Khách' },
                { num: 3 as Step, label: '3. Xác Nhận Vé' },
              ].map((item) => {
                const isActive = step === item.num;
                const isDone = step > item.num;
                return (
                  <li
                    key={item.num}
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 ${
                      isActive
                        ? 'bg-[#F5232D] text-white'
                        : isDone
                          ? 'text-emerald-700'
                          : 'text-[#637280]'
                    }`}
                  >
                    {isDone && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    <span>{item.label}</span>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {step === 1 && (
              <div className="space-y-5">
                <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-5 w-5 text-[#D60B15]" aria-hidden="true" />
                    <div>
                      <label htmlFor="booking-date" className="block text-xs font-semibold text-[#637280] uppercase">
                        Ngày khởi hành
                      </label>
                      <input
                        id="booking-date"
                        type="date"
                        min={getTodayIso()}
                        value={travelDate}
                        onChange={(e) => handleDateChange(e.target.value)}
                        className="mt-1 rounded-lg border border-[#DDE2E8] bg-white px-3 py-1 text-sm font-medium text-[#111111] focus:border-[#F5232D] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#111111]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-4 w-4 rounded border border-[#DDE2E8] bg-white" />
                      Còn trống
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-4 w-4 rounded bg-[#F5232D]" />
                      Đang chọn
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-4 w-4 rounded bg-[#E5E7EB]" />
                      Đã đặt
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {renderDeck('Tầng 1 (A01–A12)', LOWER_DECK_CABINS)}
                  {renderDeck('Tầng 2 (B01–B12)', UPPER_DECK_CABINS)}
                </div>

                {cabinError && (
                  <p role="alert" className="rounded-lg bg-[#FFF1F0] px-4 py-2.5 text-sm font-medium text-[#D60B15]">
                    {cabinError}
                  </p>
                )}
              </div>
            )}

            {step === 2 && (
              <form
                id="passenger-booking-form"
                onSubmit={handleConfirmBooking}
                noValidate
                className="grid grid-cols-1 gap-6 lg:grid-cols-12"
              >
                <div className="space-y-4 lg:col-span-7">
                  <div>
                    <label htmlFor="booking-name" className="mb-1.5 block text-sm font-medium text-[#111111]">
                      Họ và tên hành khách <span className="text-[#F5232D]">*</span>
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
                      className={`h-11 w-full rounded-lg border px-4 text-sm text-[#111111] focus:outline-none ${
                        passengerErrors.name
                          ? 'border-[#F5232D]'
                          : 'border-[#DDE2E8] focus:border-[#F5232D]'
                      }`}
                    />
                    {passengerErrors.name && (
                      <p id="booking-name-err" className="mt-1 text-xs text-[#D60B15]">
                        {passengerErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="booking-phone" className="mb-1.5 block text-sm font-medium text-[#111111]">
                      Số điện thoại liên hệ <span className="text-[#F5232D]">*</span>
                    </label>
                    <input
                      id="booking-phone"
                      name="passengerPhone"
                      type="tel"
                      inputMode="tel"
                      required
                      autoComplete="tel"
                      enterKeyHint="next"
                      placeholder="VD: 0905619619"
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
                      className={`h-11 w-full rounded-lg border px-4 text-sm text-[#111111] focus:outline-none ${
                        passengerErrors.phone
                          ? 'border-[#F5232D]'
                          : 'border-[#DDE2E8] focus:border-[#F5232D]'
                      }`}
                    />
                    {passengerErrors.phone && (
                      <p id="booking-phone-err" className="mt-1 text-xs text-[#D60B15]">
                        {passengerErrors.phone}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="booking-note" className="mb-1.5 block text-sm font-medium text-[#111111]">
                      Ghi chú điểm đón / trung chuyển (không bắt buộc)
                    </label>
                    <textarea
                      id="booking-note"
                      name="passengerNote"
                      rows={3}
                      placeholder="VD: Đón tại đường Lê Lợi hoặc sân bay Đà Nẵng..."
                      value={passengerNote}
                      onChange={(e) => setPassengerNote(e.target.value)}
                      className="w-full resize-y rounded-lg border border-[#DDE2E8] p-3.5 text-sm text-[#111111] focus:border-[#F5232D] focus:outline-none"
                    />
                  </div>

                  {submitError && (
                    <p
                      role="alert"
                      className="rounded-lg bg-[#FFF1F0] px-4 py-2.5 text-sm font-medium text-[#D60B15]"
                    >
                      {submitError}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-[#FFE4E0] bg-[#FFF7F5] p-5 lg:col-span-5">
                  <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#D60B15] uppercase">
                    <Ticket className="h-4 w-4" aria-hidden="true" />
                    Tóm tắt chuyến đi
                  </h2>
                  <dl className="space-y-3 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#637280]">Ngày đi:</dt>
                      <dd className="font-semibold text-[#111111]">{formatDateVi(travelDate)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#637280]">Giờ chạy:</dt>
                      <dd className="font-semibold text-[#111111] tabular-nums">{trip.departureTime}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#637280]">Điểm đón:</dt>
                      <dd className="text-right font-medium text-[#111111]">{trip.pickupPoint}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#637280]">Điểm trả:</dt>
                      <dd className="text-right font-medium text-[#111111]">{trip.dropoffPoint}</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-t border-dashed border-[#FFCCC7] pt-3">
                      <dt className="text-[#637280]">Cabin đã chọn:</dt>
                      <dd className="font-bold text-[#D60B15]">{[...selectedCabins].sort().join(', ')}</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-t border-[#FFCCC7] pt-3 text-base">
                      <dt className="font-semibold text-[#111111]">Tổng cộng:</dt>
                      <dd className="font-bold text-[#F5232D] tabular-nums">
                        {formatVnd(selectedCabins.length * trip.price)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </form>
            )}

            {step === 3 && confirmedTicket && (
              <div className="mx-auto max-w-xl space-y-5 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-[#111111]">Đặt Vé Thành Công!</h2>
                  <p className="mt-1 text-sm text-[#637280]">
                    Vé điện tử đã được lưu trên hệ thống. Vui lòng giữ mã vé dưới đây để tra cứu và
                    lên xe.
                  </p>
                </div>

                <div className="overflow-hidden rounded-xl border border-[#FFE4E0] bg-[#FFF7F5] text-left">
                  <div className="tqd-header-bg flex items-center justify-between px-5 py-3.5 text-white">
                    <div>
                      <span className="block text-[11px] tracking-widest text-white/80 uppercase">
                        Mã vé điện tử
                      </span>
                      <span className="text-xl font-bold tracking-wider tabular-nums">
                        {confirmedTicket.ticketCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Đã sao chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4 bg-white p-5 text-sm">
                    <div>
                      <span className="text-xs text-[#637280]">Hành khách</span>
                      <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-[#111111]">
                        <User className="h-3.5 w-3.5 text-[#D60B15]" aria-hidden="true" />
                        {confirmedTicket.passengerName}
                      </p>
                      <p className="text-xs text-[#637280] tabular-nums">
                        {confirmedTicket.passengerPhone}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-[#637280]">Ngày &amp; Giờ chạy</span>
                      <p className="mt-0.5 font-semibold text-[#111111] tabular-nums">
                        {confirmedTicket.departureTime} · {formatDateVi(confirmedTicket.travelDate)}
                      </p>
                      <p className="text-xs text-[#637280]">{confirmedTicket.routeLabel}</p>
                    </div>
                    <div>
                      <span className="text-xs text-[#637280]">Số Cabin</span>
                      <p className="mt-0.5 font-bold text-[#D60B15]">
                        {confirmedTicket.cabins.join(', ')}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-[#637280]">Tổng thanh toán</span>
                      <p className="mt-0.5 text-base font-bold text-[#F5232D] tabular-nums">
                        {formatVnd(confirmedTicket.totalPrice)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleGoToLookup}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#F5232D] px-6 text-sm font-medium text-white hover:bg-[#D60B15]"
                  >
                    <Ticket className="h-4 w-4" aria-hidden="true" />
                    <span>Xem trong Tra Cứu Vé</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    className="h-11 rounded-full border border-[#DDE2E8] bg-white px-6 text-sm font-medium text-[#111111] hover:bg-[#F7F7F7]"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer Bar */}
          {step !== 3 && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E7EB] bg-[#FAFAFA] px-6 py-4">
              <div>
                <p className="text-xs text-[#637280]">
                  {selectedCabins.length > 0
                    ? `Đã chọn ${selectedCabins.length} cabin: ${[...selectedCabins].sort().join(', ')}`
                    : 'Chưa chọn cabin nào'}
                </p>
                <p className="text-xl font-bold text-[#F5232D] tabular-nums">
                  {formatVnd(selectedCabins.length * trip.price)}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {step === 2 && (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#DDE2E8] bg-white px-5 text-sm font-medium text-[#111111] hover:bg-[#F7F7F7]"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Chọn lại</span>
                  </button>
                )}

                {step === 1 ? (
                  <button
                    type="button"
                    onClick={goToPassengerStep}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#F5232D] px-7 text-sm font-medium text-white hover:bg-[#D60B15]"
                  >
                    <span>Tiếp tục</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="passenger-booking-form"
                    disabled={isSubmitting}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#F5232D] px-7 text-sm font-medium text-white hover:bg-[#D60B15] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isSubmitting
                        ? 'Đang xử lý...'
                        : `Xác nhận đặt vé (${formatVnd(selectedCabins.length * trip.price)})`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
