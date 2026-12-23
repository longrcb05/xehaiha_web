import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BedDouble,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Printer,
  User,
  XCircle,
} from 'lucide-react';
import { useBooking } from '../context/BookingContext';
import { useLanguage } from '../context/LanguageContext';
import { COMPANY_INFO, formatDateVi, formatVnd } from '../data/busData';
import { VEXERE_TICKET_LOOKUP_URL } from '../utils/vexere';
import type { BookingTicket } from '../types';

export function TicketLookupPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { tickets, findTickets, lookupTickets, cancelTicket } = useBooking();
  const { t } = useLanguage();

  const initialCode = searchParams.get('code') || '';
  const [phoneInput, setPhoneInput] = useState('');
  const [codeInput, setCodeInput] = useState(initialCode);
  const [hasSearched, setHasSearched] = useState(Boolean(initialCode));
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<BookingTicket[]>(() =>
    initialCode ? findTickets(initialCode) : [],
  );
  const [confirmCancelCode, setConfirmCancelCode] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    const codeParam = searchParams.get('code');
    if (codeParam) {
      setCodeInput(codeParam);
      setHasSearched(true);
      lookupTickets({ code: codeParam }).then(setResults);
    } else if (hasSearched) {
      const termCode = codeInput.trim();
      const termPhone = phoneInput.trim();
      if (termCode || termPhone) {
        lookupTickets({ code: termCode, phone: termPhone }).then(setResults);
      }
    }
  }, [tickets, searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const runLookup = async (phoneVal: string, codeVal: string) => {
    const cleanPhone = phoneVal.trim();
    const cleanCode = codeVal.trim();
    setStatusMessage('');
    setConfirmCancelCode(null);

    if (!cleanPhone && !cleanCode) {
      setResults([]);
      setHasSearched(false);
      setSearchParams({});
      return;
    }

    setIsSearching(true);
    try {
      if (cleanCode) {
        setSearchParams({ code: cleanCode });
      } else {
        setSearchParams({});
      }
      const matched = await lookupTickets({ phone: cleanPhone, code: cleanCode });
      setResults(matched);
      setHasSearched(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(phoneInput, codeInput);
  };

  const handleQuickChip = (ticketCode: string) => {
    setPhoneInput('');
    setCodeInput(ticketCode);
    void runLookup('', ticketCode);
  };

  const handleConfirmCancel = async (ticketCode: string) => {
    await cancelTicket(ticketCode);
    setConfirmCancelCode(null);
    setStatusMessage(`Đã hủy thành công mã vé ${ticketCode}. Cabin đã được mở lại trên hệ thống.`);
  };

  return (
    <div className="bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-[1128px] px-4">
        {/* Centered Lookup Form matching /tra-cuu-ve screenshot */}
        <search>
          <form
            onSubmit={handleSubmit}
            aria-label="Tra cứu thông tin đặt vé"
            className="mx-auto max-w-[560px] space-y-4"
          >
            <h1 className="mb-6 text-center text-[22px] font-semibold text-[#D60B15] uppercase sm:text-2xl">
              {t('TRA CỨU THÔNG TIN ĐẶT VÉ', 'TICKET BOOKING LOOKUP')}
            </h1>

            <div>
              <label htmlFor="lookup-phone" className="sr-only">
                {t('Số điện thoại', 'Phone number')}
              </label>
              <input
                id="lookup-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder={t('Vui lòng nhập số điện thoại', 'Enter your phone number')}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#E5E7EB] bg-white px-4 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:border-[#F5232D] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="lookup-code" className="sr-only">
                {t('Mã vé', 'Ticket code')}
              </label>
              <input
                id="lookup-code"
                name="code"
                type="text"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder={t('Vui lòng nhập mã vé (VD: HH260315)', 'Enter ticket code (e.g. HH260315)')}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#E5E7EB] bg-white px-4 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:border-[#F5232D] focus:outline-none"
              />
            </div>

            <div className="pt-2 text-center">
              <button
                type="submit"
                disabled={isSearching}
                className="h-11 w-[220px] rounded-full bg-[#EBF1FB] text-sm font-medium text-[#D60B15] transition-colors hover:bg-[#F5232D] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5232D] disabled:opacity-60"
              >
                {isSearching ? t('Đang tra cứu...', 'Searching...') : t('Tra cứu', 'Lookup')}
              </button>
            </div>

            {/* Quick select recent / demo tickets */}
            {tickets.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-4 text-xs">
                <span className="text-[#637280]">Tra cứu nhanh:</span>
                {tickets.slice(0, 5).map((t) => (
                  <button
                    key={t.ticketCode}
                    type="button"
                    onClick={() => handleQuickChip(t.ticketCode)}
                    className={`rounded-full border px-3 py-1 font-medium tabular-nums transition-colors ${
                      codeInput.toUpperCase() === t.ticketCode
                        ? 'border-[#F5232D] bg-[#FFF1F0] text-[#D60B15]'
                        : 'border-[#E5E7EB] bg-[#F7F7F7] text-[#111111] hover:border-[#F5232D]/50 hover:bg-[#FFF7F5]'
                    }`}
                  >
                    {t.ticketCode}
                    {t.status === 'cancelled' ? ' (Đã hủy)' : ''}
                  </button>
                ))}
              </div>
            )}
            {/* Vexere & Zalo Direct Lookup Helper */}
            <div className="mt-6 rounded-xl border border-[#FFE4E0] bg-[#FFF7F5] p-4 text-center text-xs text-[#4A4A4A]">
              <p>
                {t(
                  'Quý khách đặt vé trực tuyến qua hệ thống Vexere hoặc Zalo?',
                  'Booked directly on Vexere or via Zalo?',
                )}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
                <a
                  href={VEXERE_TICKET_LOOKUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-full bg-[#F5232D] px-4 py-1.5 font-semibold text-white hover:bg-[#D60B15]"
                >
                  {t('Tra cứu vé trên Vexere', 'Check Ticket on Vexere')}
                </a>
                <a
                  href={COMPANY_INFO.zaloUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-full bg-[#0068FF] px-4 py-1.5 font-semibold text-white hover:opacity-90"
                >
                  {t('Hỗ trợ Zalo', 'Zalo Support')} ({COMPANY_INFO.hotline})
                </a>
              </div>
            </div>
          </form>
        </search>

        {/* Status Notification */}
        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mx-auto mt-8 flex max-w-[780px] items-center gap-2.5 rounded-xl border border-[#FFE4E0] bg-[#FFF7F5] px-4 py-3 text-sm font-medium text-[#D60B15]"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Search Results */}
        {hasSearched && (
          <div className="mx-auto mt-10 max-w-[820px] space-y-6">
            {results.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DDE2E8] bg-[#FFF7F5] p-10 text-center">
                <XCircle className="mx-auto h-11 w-11 text-[#D60B15]/50" aria-hidden="true" />
                <h2 className="mt-3 text-base font-semibold text-[#111111]">
                  Không tìm thấy thông tin vé phù hợp
                </h2>
                <p className="mt-1 text-sm text-[#637280]">
                  Vui lòng kiểm tra lại số điện thoại hoặc mã vé, hoặc gọi tổng đài{' '}
                  <a
                    href={`tel:${COMPANY_INFO.hotlineRaw}`}
                    className="font-semibold text-[#D60B15] underline"
                  >
                    {COMPANY_INFO.hotline}
                  </a>
                  .
                </p>
                <div className="mt-5">
                  <Link
                    to="/lichtrinh"
                    className="inline-flex h-10 items-center justify-center rounded-full bg-[#F5232D] px-6 text-sm font-medium text-white hover:bg-[#D60B15]"
                  >
                    Đặt vé chuyến mới
                  </Link>
                </div>
              </div>
            ) : (
              results.map((ticket) => {
                const isConfirmed = ticket.status === 'confirmed';
                const isConfirmingCancel = confirmCancelCode === ticket.ticketCode;
                return (
                  <article
                    key={ticket.ticketCode}
                    className="tqd-card-shadow overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white"
                  >
                    <div
                      className={`flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-white ${
                        isConfirmed ? 'tqd-header-bg' : 'bg-neutral-600'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-xs">
                          <img
                            src={COMPANY_INFO.logoUrl}
                            alt="Logo Hải Hà"
                            className="h-full w-full object-contain"
                          />
                        </span>
                        <div>
                          <p className="text-[11px] font-medium tracking-widest text-white/85 uppercase">
                            Vé điện tử · {COMPANY_INFO.brandName}
                          </p>
                          <h2 className="text-xl font-bold tracking-wider tabular-nums">
                            {ticket.ticketCode}
                          </h2>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
                          isConfirmed
                            ? 'bg-white text-[#D60B15]'
                            : 'bg-black/30 text-white/90'
                        }`}
                      >
                        {isConfirmed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {isConfirmed ? 'Đã xác nhận' : 'Đã hủy vé'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
                      <div className="space-y-4 md:col-span-8">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xl font-bold text-[#D60B15]">
                            {ticket.routeLabel}
                          </span>
                          <span className="rounded-full bg-[#FFF7F5] px-3 py-0.5 text-xs font-medium text-[#D60B15]">
                            {ticket.vehicle}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#F3F4F6] bg-[#FAFAFA] p-4 sm:grid-cols-2">
                          <div className="flex items-start gap-2.5">
                            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#D60B15]" aria-hidden="true" />
                            <div>
                              <span className="block text-xs text-[#637280]">Ngày khởi hành</span>
                              <span className="font-semibold text-[#111111]">
                                {formatDateVi(ticket.travelDate)}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-start gap-2.5">
                            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#D60B15]" aria-hidden="true" />
                            <div>
                              <span className="block text-xs text-[#637280]">Giờ xe chạy</span>
                              <span className="font-semibold text-[#111111] tabular-nums">
                                {ticket.departureTime}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-start gap-2.5">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D60B15]" aria-hidden="true" />
                            <div>
                              <span className="block text-xs text-[#637280]">Điểm đón</span>
                              <span className="font-medium text-[#111111]">{ticket.pickupPoint}</span>
                            </div>
                          </div>
                          <div className="flex items-start gap-2.5">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F5232D]" aria-hidden="true" />
                            <div>
                              <span className="block text-xs text-[#637280]">Điểm trả</span>
                              <span className="font-medium text-[#111111]">{ticket.dropoffPoint}</span>
                            </div>
                          </div>
                        </div>

                        {ticket.passengerNote && (
                          <p className="text-xs text-[#637280]">
                            <strong className="text-[#111111]">Ghi chú:</strong> {ticket.passengerNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col justify-between space-y-4 border-t border-dashed border-[#E5E7EB] pt-5 md:col-span-4 md:border-t-0 md:border-l md:pt-0 md:pl-6">
                        <div className="space-y-3 text-sm">
                          <div>
                            <span className="text-xs text-[#637280]">Hành khách</span>
                            <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-[#111111]">
                              <User className="h-4 w-4 text-[#D60B15]" aria-hidden="true" />
                              {ticket.passengerName}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#637280] tabular-nums">
                              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                              {ticket.passengerPhone}
                            </p>
                          </div>

                          <div>
                            <span className="text-xs text-[#637280]">Cabin đã đặt</span>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {ticket.cabins.map((cabin) => (
                                <span
                                  key={cabin}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#FFF1F0] px-2.5 py-1 text-xs font-bold text-[#D60B15]"
                                >
                                  <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                                  {cabin}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="border-t border-[#F3F4F6] pt-2">
                            <span className="text-xs text-[#637280]">Tổng thanh toán</span>
                            <p className="text-2xl font-bold text-[#F5232D] tabular-nums">
                              {formatVnd(ticket.totalPrice)}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2 pt-2">
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-[#DDE2E8] bg-white px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F7F7]"
                          >
                            <Printer className="h-4 w-4" aria-hidden="true" />
                            <span>In vé điện tử</span>
                          </button>

                          {isConfirmed && !isConfirmingCancel && (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelCode(ticket.ticketCode)}
                              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#FFF1F0] px-4 py-2 text-xs font-medium text-[#D60B15] hover:bg-[#FFE0DC]"
                            >
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                              <span>Hủy vé này</span>
                            </button>
                          )}

                          {isConfirmed && isConfirmingCancel && (
                            <div className="rounded-xl border border-[#FFCCC7] bg-[#FFF7F5] p-3 text-xs">
                              <p className="flex items-center gap-1.5 font-semibold text-[#D60B15]">
                                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                Xác nhận hủy mã vé {ticket.ticketCode}?
                              </p>
                              <div className="mt-2.5 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleConfirmCancel(ticket.ticketCode)}
                                  className="flex-1 rounded-full bg-[#F5232D] px-3 py-1.5 font-medium text-white hover:bg-[#D60B15]"
                                >
                                  Đồng ý hủy
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelCode(null)}
                                  className="flex-1 rounded-full border border-[#DDE2E8] bg-white px-3 py-1.5 font-medium text-[#111111] hover:bg-[#F7F7F7]"
                                >
                                  Giữ vé
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
