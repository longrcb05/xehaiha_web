import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, CalendarDays, ExternalLink, ListFilter, Search } from 'lucide-react';
import { COMPANY_INFO, formatDateVi, formatVnd, getTodayIso } from '../data/busData';
import { useBooking } from '../context/BookingContext';
import { useLanguage } from '../context/LanguageContext';
import { DatePickerField } from '../components/DatePickerField';
import { VexereBookingFrame } from '../components/VexereBookingFrame';
import { buildVexereBookingUrl } from '../utils/vexere';
import type { RouteDirection, ScheduleTrip } from '../types';

export function SchedulePage() {
  const [searchParams] = useSearchParams();
  const { trips } = useBooking();
  const { lang, t } = useLanguage();

  const initialDirParam = searchParams.get('direction');
  const initialOrigin = searchParams.get('origin') || '';
  const initialDir: RouteDirection =
    initialDirParam === 'dn-qb' || initialOrigin.toLowerCase().includes('đà nẵng')
      ? 'dn-qb'
      : 'qb-dn';

  const [activeTab, setActiveTab] = useState<'live' | 'table'>('live');
  const [direction, setDirection] = useState<RouteDirection>(initialDir);
  const [originQuery, setOriginQuery] = useState<string>(initialOrigin);
  const [destQuery, setDestQuery] = useState<string>(searchParams.get('destination') || '');
  const [selectedDate, setSelectedDate] = useState<string>(
    searchParams.get('date') || getTodayIso(),
  );

  const handleSwap = () => {
    setOriginQuery(destQuery);
    setDestQuery(originQuery);
    setDirection((prev) => (prev === 'qb-dn' ? 'dn-qb' : 'qb-dn'));
  };

  const filteredTrips = useMemo(() => {
    const oq = originQuery.trim().toLowerCase();
    const dq = destQuery.trim().toLowerCase();

    return trips.filter((trip) => {
      const routeOrigin =
        trip.direction === 'qb-dn'
          ? `quảng bình đồng hới ${trip.pickupPoint}`
          : `đà nẵng ${trip.pickupPoint}`;
      const routeDest =
        trip.direction === 'qb-dn'
          ? `đà nẵng ${trip.dropoffPoint}`
          : `quảng bình đồng hới ${trip.dropoffPoint}`;

      const matchOrigin = !oq || routeOrigin.toLowerCase().includes(oq);
      const matchDest = !dq || routeDest.toLowerCase().includes(dq);
      return matchOrigin && matchDest;
    });
  }, [trips, originQuery, destQuery]);

  const qbToDn = filteredTrips.filter((trip) => trip.direction === 'qb-dn');
  const dnToQb = filteredTrips.filter((trip) => trip.direction === 'dn-qb');

  const renderGroupCard = (groupTitle: string, groupTrips: ScheduleTrip[]) => {
    if (groupTrips.length === 0) return null;
    return (
      <div className="mb-5 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] bg-[#FFF7F5] px-5 py-2.5">
          <span className="text-sm font-semibold text-[#D60B15]">{groupTitle}</span>
          <span className="text-xs font-medium text-[#637280]">
            {t('Ngày', 'Date')} {formatDateVi(selectedDate)} · {groupTrips.length}{' '}
            {t('chuyến', 'trips')}
          </span>
        </div>

        <div className="schedule-table-wrapper">
          <table className="schedule-table text-left text-[15px]">
            <caption className="sr-only">
              Lịch trình {groupTitle} ngày {formatDateVi(selectedDate)}
            </caption>
            <thead className="sr-only">
              <tr>
                <th>Tuyến xe &amp; Giờ chạy</th>
                <th>Điểm đón</th>
                <th>Điểm trả</th>
                <th>Loại xe</th>
                <th>Giá vé</th>
                <th>Đặt vé</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {groupTrips.map((trip) => {
                const tripVexereUrl = buildVexereBookingUrl({
                  direction: trip.direction,
                  travelDate: selectedDate,
                  lang,
                });
                return (
                  <tr key={trip.id} className="transition-colors hover:bg-[#FFF7F5]/60">
                    <th scope="row" className="px-5 py-4 font-medium whitespace-nowrap">
                      <span className="block text-[15px] font-medium text-[#D60B15]">
                        {trip.pickupPoint} – {trip.direction === 'qb-dn' ? 'Đà Nẵng' : 'Đồng Hới'}
                      </span>
                      <span className="mt-0.5 block text-xs font-normal text-[#637280] tabular-nums">
                        {t('Khởi hành:', 'Depart:')}{' '}
                        <strong className="text-[#111111]">{trip.departureTime}</strong> (
                        {t('Đến', 'Arr')} ~{trip.arrivalEstimate})
                      </span>
                    </th>
                    <td data-col="pickup" className="px-4 py-4 text-sm text-[#111111]">
                      {trip.pickupPoint}
                    </td>
                    <td data-col="dropoff" className="px-4 py-4 text-sm text-[#637280]">
                      {trip.dropoffPoint}
                    </td>
                    <td
                      data-col="vehicle"
                      className="px-4 py-4 text-sm text-[#111111] whitespace-nowrap"
                    >
                      {trip.vehicle}
                    </td>
                    <td
                      data-col="price"
                      className="px-4 py-4 text-[15px] font-semibold text-[#000000] whitespace-nowrap tabular-nums"
                    >
                      {formatVnd(trip.price)}
                    </td>
                    <td data-col="action" className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDirection(trip.direction);
                            setActiveTab('live');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="inline-flex min-h-9 flex-1 items-center justify-center rounded-full bg-[#F5232D] px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#D60B15] md:flex-none"
                        >
                          {t('Chọn ghế ngay', 'Select Seat')}
                        </button>
                        <a
                          href={tripVexereUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={t('Mở trên Vexere', 'Open on Vexere')}
                          className="inline-flex min-h-9 items-center justify-center gap-1 rounded-full border border-[#DDE2E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#FFF7F5] hover:text-[#D60B15]"
                        >
                          <span>Vexere</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <a
                          href={COMPANY_INFO.zaloUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center justify-center rounded-full bg-[#0068FF] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          Zalo
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white py-8 sm:py-10">
      <div className="mx-auto max-w-[1128px] px-4">
        {/* Mode Switch Tabs + Direction + Date Controls */}
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 lg:flex-row lg:items-center">
          {/* View Mode Tabs */}
          <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setActiveTab('live')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === 'live'
                  ? 'bg-[#F5232D] text-white shadow-xs'
                  : 'text-[#4A4A4A] hover:text-[#D60B15]'
              }`}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <span>{t('Chọn ghế & Đặt vé trực tiếp', 'Live Seat Map & Booking')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('table')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === 'table'
                  ? 'bg-[#F5232D] text-white shadow-xs'
                  : 'text-[#4A4A4A] hover:text-[#D60B15]'
              }`}
            >
              <ListFilter className="h-4 w-4" aria-hidden="true" />
              <span>{t('Bảng giờ chạy cố định', 'Daily Timetable')}</span>
            </button>
          </div>

          {/* Direction Switch + ListView Date Picker */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-[#DDE2E8]">
              <button
                type="button"
                onClick={() => setDirection('qb-dn')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  direction === 'qb-dn'
                    ? 'bg-[#FFF1F0] text-[#D60B15]'
                    : 'text-[#637280] hover:text-[#111111]'
                }`}
              >
                {t('Quảng Bình → Đà Nẵng', 'Quang Binh → Da Nang')}
              </button>
              <button
                type="button"
                onClick={() => setDirection('dn-qb')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  direction === 'dn-qb'
                    ? 'bg-[#FFF1F0] text-[#D60B15]'
                    : 'text-[#637280] hover:text-[#111111]'
                }`}
              >
                {t('Đà Nẵng → Quảng Bình', 'Da Nang → Quang Binh')}
              </button>
            </div>

            <div className="w-full sm:w-48">
              <DatePickerField
                id="schedule-date-picker"
                label=""
                compact
                align="right"
                value={selectedDate}
                minDate={getTodayIso()}
                onChange={setSelectedDate}
              />
            </div>
          </div>
        </div>

        {/* TAB 1: EMBEDDED LIVE VEXERE SEAT SELECTION & CHECKOUT */}
        {activeTab === 'live' ? (
          <VexereBookingFrame direction={direction} travelDate={selectedDate} />
        ) : (
          /* TAB 2: REFERENCE TIMETABLE */
          <div>
            <search>
              <div className="mx-auto mb-6 flex max-w-[780px] flex-col items-center gap-3 sm:flex-row">
                <div className="relative grid w-full flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#637280]"
                      aria-hidden="true"
                    />
                    <input
                      id="schedule-origin-filter"
                      name="origin"
                      type="search"
                      aria-label={t('Nhập điểm đi', 'Enter departure')}
                      placeholder={t(
                        'Nhập điểm đi (VD: Đồng Hới, Nhân Trạch...)',
                        'Departure (e.g. Dong Hoi, Nhan Trach...)',
                      )}
                      value={originQuery}
                      onChange={(e) => setOriginQuery(e.target.value)}
                      className="h-11 w-full rounded-full border border-[#DDE2E8] bg-white pr-5 pl-11 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:border-[#F5232D] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSwap}
                    aria-label={t('Đổi điểm đi và điểm đến', 'Swap departure and destination')}
                    className="z-10 mx-auto -my-1 flex h-8 w-8 items-center justify-center rounded-full border border-[#DDE2E8] bg-white text-[#F5232D] shadow-xs transition-transform hover:scale-105 sm:absolute sm:top-1/2 sm:left-1/2 sm:my-0 sm:-translate-x-1/2 sm:-translate-y-1/2"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#637280] sm:left-6"
                      aria-hidden="true"
                    />
                    <input
                      id="schedule-dest-filter"
                      name="destination"
                      type="search"
                      aria-label={t('Nhập điểm đến', 'Enter destination')}
                      placeholder={t(
                        'Nhập điểm đến (VD: Đà Nẵng, Đồng Hới...)',
                        'Destination (e.g. Da Nang, Dong Hoi...)',
                      )}
                      value={destQuery}
                      onChange={(e) => setDestQuery(e.target.value)}
                      className="h-11 w-full rounded-full border border-[#DDE2E8] bg-white pr-5 pl-11 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:border-[#F5232D] focus:outline-none sm:pl-12"
                    />
                  </div>
                </div>
              </div>
            </search>

            <div className="mb-4 hidden grid-cols-12 items-center rounded-xl border border-[#E5E7EB] bg-white px-5 py-3.5 text-sm font-semibold text-[#111111] lg:grid">
              <div className="col-span-3">{t('Tuyến xe', 'Route')}</div>
              <div className="col-span-2">{t('Điểm đón', 'Pickup')}</div>
              <div className="col-span-2">{t('Điểm trả', 'Drop-off')}</div>
              <div className="col-span-2">{t('Loại xe', 'Vehicle')}</div>
              <div className="col-span-1">{t('Giá vé', 'Fare')}</div>
              <div className="col-span-2 text-right">{t('Đặt vé', 'Book')}</div>
            </div>

            {qbToDn.length === 0 && dnToQb.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DDE2E8] bg-[#FFF7F5] p-10 text-center">
                <p className="text-base font-semibold text-[#111111]">
                  {t(
                    'Không tìm thấy chuyến xe phù hợp với điểm đi / điểm đến bạn nhập',
                    'No trips matched your departure / destination filter',
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOriginQuery('');
                    setDestQuery('');
                  }}
                  className="mt-4 rounded-full bg-[#F5232D] px-6 py-2 text-sm font-medium text-white hover:bg-[#D60B15]"
                >
                  {t('Xem toàn bộ lịch trình', 'View all schedules')}
                </button>
              </div>
            ) : (
              <>
                {renderGroupCard(t('Tuyến Quảng Bình → Đà Nẵng', 'Quang Binh → Da Nang'), qbToDn)}
                {renderGroupCard(t('Tuyến Đà Nẵng → Quảng Bình', 'Da Nang → Quang Binh'), dnToQb)}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
