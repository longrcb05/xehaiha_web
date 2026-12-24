import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Clock,
  MapPin,
  Moon,
  PhoneCall,
  RotateCcw,
  Sun,
  Tag,
  Ticket,
} from 'lucide-react';
import {
  COMPANY_INFO,
  detectRouteZone,
  formatDateVi,
  formatVnd,
  getTodayIso,
  POPULAR_ROUTE_GROUPS,
  resolveSegmentPricing,
  resolveStopTimeForTrip,
} from '../data/busData';
import { useBooking } from '../context/BookingContext';
import { useLanguage } from '../context/LanguageContext';
import { DatePickerField } from '../components/DatePickerField';
import { api } from '../services/api';
import type { RouteDirection, ScheduleTrip } from '../types';

type TimeSlotFilter = 'all' | 'day' | 'night';

const ORIGIN_GROUPS = [
  {
    label: 'Quảng Bình',
    options: ['Đồng Hới', 'Quang Phú', 'Nhân Trạch', 'Lệ Thủy'],
  },
  {
    label: 'Quảng Trị',
    options: ['Quảng Trị', 'Hồ Xá', 'Đông Hà', 'Thị Xã Quảng Trị'],
  },
  {
    label: 'Đà Nẵng – Huế',
    options: ['Đà Nẵng', 'Huế'],
  },
] as const;

const LISTED_QUICK_ROUTES = POPULAR_ROUTE_GROUPS.flatMap((group) =>
  group.items.map((item) => {
    const seg = resolveSegmentPricing(group.origin, item.destination);
    return {
      key: `${group.origin}-${item.destination}`,
      origin: group.origin,
      destination: item.destination,
      direction: (seg?.direction ?? 'qb-dn') as RouteDirection,
      price: item.price,
      meta: item.meta,
    };
  }),
);

function addDaysIso(baseIso: string, delta: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function getHourFromTime(timeStr: string): number {
  const hh = Number(timeStr.split(':')[0]);
  return Number.isNaN(hh) ? 12 : hh;
}

export function SchedulePage() {
  const [searchParams] = useSearchParams();
  const { trips, settings, availabilityVersion, openBooking, getOccupiedCabins } = useBooking();
  const { t } = useLanguage();

  const todayIso = getTodayIso();
  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  const initialOrigin = searchParams.get('origin') || '';
  const initialDest = searchParams.get('destination') || '';
  const initialSegment = resolveSegmentPricing(initialOrigin, initialDest);
  const initialDirParam = searchParams.get('direction');
  const initialDir: 'all' | RouteDirection = initialSegment
    ? initialSegment.direction
    : initialDirParam === 'qb-dn' || initialDirParam === 'dn-qb'
      ? initialDirParam
      : 'all';

  const [directionFilter, setDirectionFilter] = useState<'all' | RouteDirection>(initialDir);
  const [originQuery, setOriginQuery] = useState<string>(initialOrigin);
  const [destQuery, setDestQuery] = useState<string>(initialDest);
  const [timeSlot, setTimeSlot] = useState<TimeSlotFilter>('all');
  const [selectedDate, setSelectedDate] = useState<string>(searchParams.get('date') || todayIso);
  const [liveAvailability, setLiveAvailability] = useState<Record<string, number>>({});

  // Sync live seat counts directly from Backend
  useEffect(() => {
    let active = true;
    api
      .getTrips({ date: selectedDate })
      .then((enriched) => {
        if (!active) return;
        const map: Record<string, number> = {};
        for (const item of enriched) {
          map[item.id] = item.availableCount;
        }
        setLiveAvailability(map);
      })
      .catch(() => {
        // Fallback to local calculation when backend is offline
      });
    return () => {
      active = false;
    };
  }, [selectedDate, availabilityVersion]);

  const activeSegment = useMemo(
    () => resolveSegmentPricing(originQuery, destQuery),
    [originQuery, destQuery],
  );

  // Smart destination options based on selected origin so user never picks an invalid same-zone pair
  const destinationGroups = useMemo(() => {
    const oZone = detectRouteZone(originQuery);
    if (!oZone) return ORIGIN_GROUPS;
    if (oZone === 'qb' || oZone === 'qt') {
      return [{ label: 'Điểm đến phổ biến', options: ['Đà Nẵng', 'Huế'] }] as const;
    }
    return [
      { label: 'Quảng Bình', options: ['Đồng Hới', 'Quang Phú', 'Nhân Trạch', 'Lệ Thủy'] },
      { label: 'Quảng Trị', options: ['Hồ Xá', 'Đông Hà', 'Quảng Trị', 'Thị Xã Quảng Trị'] },
    ] as const;
  }, [originQuery]);

  // Quick route chips filtered cleanly by current direction
  const visibleQuickRoutes = useMemo(() => {
    if (directionFilter === 'all') return LISTED_QUICK_ROUTES;
    return LISTED_QUICK_ROUTES.filter((r) => r.direction === directionFilter);
  }, [directionFilter]);

  const hasActiveFilter = Boolean(
    originQuery || destQuery || directionFilter !== 'all' || timeSlot !== 'all',
  );

  const handleOriginChange = (nextOrigin: string) => {
    setOriginQuery(nextOrigin);
    if (!nextOrigin) {
      return;
    }
    const oZone = detectRouteZone(nextOrigin);
    const dZone = detectRouteZone(destQuery);
    // Auto-clear incompatible destination if user switches to same zone or reversed invalid combo
    if (
      dZone &&
      (oZone === dZone ||
        ((oZone === 'qb' || oZone === 'qt') && (dZone === 'qb' || dZone === 'qt')) ||
        ((oZone === 'dn' || oZone === 'hue') && (dZone === 'dn' || dZone === 'hue')))
    ) {
      const defaultDest = oZone === 'qb' || oZone === 'qt' ? 'Đà Nẵng' : 'Đồng Hới';
      setDestQuery(defaultDest);
      const seg = resolveSegmentPricing(nextOrigin, defaultDest);
      setDirectionFilter(seg ? seg.direction : 'all');
      return;
    }
    const seg = resolveSegmentPricing(nextOrigin, destQuery);
    if (seg) {
      setDirectionFilter(seg.direction);
    } else if (oZone === 'qb' || oZone === 'qt') {
      setDirectionFilter('qb-dn');
    } else if (oZone === 'dn' || oZone === 'hue') {
      setDirectionFilter('dn-qb');
    }
  };

  const handleDestChange = (nextDest: string) => {
    setDestQuery(nextDest);
    const seg = resolveSegmentPricing(originQuery, nextDest);
    if (seg) {
      setDirectionFilter(seg.direction);
    } else {
      const dZone = detectRouteZone(nextDest);
      if (dZone === 'dn' || dZone === 'hue') setDirectionFilter('qb-dn');
      else if (dZone === 'qb' || dZone === 'qt') setDirectionFilter('dn-qb');
    }
  };

  const handleSwap = () => {
    const nextOrigin = destQuery;
    const nextDest = originQuery;
    setOriginQuery(nextOrigin);
    setDestQuery(nextDest);
    const swappedSegment = resolveSegmentPricing(nextOrigin, nextDest);
    if (swappedSegment) {
      setDirectionFilter(swappedSegment.direction);
    } else if (directionFilter === 'qb-dn') {
      setDirectionFilter('dn-qb');
    } else if (directionFilter === 'dn-qb') {
      setDirectionFilter('qb-dn');
    }
  };

  const handleApplyQuickRoute = (origin: string, destination: string) => {
    const isSame =
      originQuery.trim().toLowerCase() === origin.toLowerCase() &&
      destQuery.trim().toLowerCase() === destination.toLowerCase();
    if (isSame) {
      setOriginQuery('');
      setDestQuery('');
      return;
    }
    setOriginQuery(origin);
    setDestQuery(destination);
    const seg = resolveSegmentPricing(origin, destination);
    setDirectionFilter(seg ? seg.direction : 'all');
  };

  const handleClearFilters = () => {
    setOriginQuery('');
    setDestQuery('');
    setDirectionFilter('all');
    setTimeSlot('all');
  };

  const filteredTrips = useMemo(() => {
    const oZone = detectRouteZone(originQuery);
    const dZone = detectRouteZone(destQuery);

    return trips.filter((trip) => {
      if (activeSegment && trip.direction !== activeSegment.direction) return false;
      if (!activeSegment && directionFilter !== 'all' && trip.direction !== directionFilter) {
        return false;
      }

      if (!activeSegment && oZone) {
        if ((oZone === 'qb' || oZone === 'qt') && trip.direction !== 'qb-dn') return false;
        if ((oZone === 'dn' || oZone === 'hue') && trip.direction !== 'dn-qb') return false;
      }
      if (!activeSegment && dZone) {
        if ((dZone === 'dn' || dZone === 'hue') && trip.direction !== 'qb-dn') return false;
        if ((dZone === 'qb' || dZone === 'qt') && trip.direction !== 'dn-qb') return false;
      }

      if (timeSlot !== 'all') {
        const stopInfo = resolveStopTimeForTrip(
          trip,
          activeSegment ? activeSegment.originLabel : originQuery,
        );
        const hour = getHourFromTime(stopInfo.time);
        if (timeSlot === 'day' && hour >= 17) return false;
        if (timeSlot === 'night' && hour < 17) return false;
      }

      return true;
    });
  }, [trips, activeSegment, directionFilter, originQuery, destQuery, timeSlot]);

  const qbToDn = filteredTrips.filter((trip) => trip.direction === 'qb-dn');
  const dnToQb = filteredTrips.filter((trip) => trip.direction === 'dn-qb');

  const renderGroupCard = (groupTitle: string, groupTrips: ScheduleTrip[]) => {
    if (groupTrips.length === 0) return null;
    return (
      <div className="mb-6 overflow-hidden rounded-3xl border border-stone-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-[#1c1917] uppercase">{groupTitle}</span>
            {activeSegment && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                {activeSegment.meta} · {formatVnd(activeSegment.price)}/cabin
              </span>
            )}
          </div>
          <span className="text-xs font-semibold text-[#991b1b] tabular-nums">
            {t('Ngày', 'Date')} {formatDateVi(selectedDate)} · {groupTrips.length}{' '}
            {t('chuyến', 'trips')}
          </span>
        </div>

        <div className="divide-y divide-stone-100">
          {groupTrips.map((trip) => {
            const occupied = getOccupiedCabins(trip.id, selectedDate).size;
            const available =
              liveAvailability[trip.id] !== undefined
                ? liveAvailability[trip.id]
                : Math.max(0, trip.totalCabins - occupied);

            const stopInfo = resolveStopTimeForTrip(
              trip,
              activeSegment ? activeSegment.originLabel : originQuery,
            );
            const displayPrice = activeSegment ? activeSegment.price : trip.price;
            const displayTitle = activeSegment
              ? `${activeSegment.originLabel} → ${activeSegment.destinationLabel}`
              : `${trip.pickupPoint} → ${trip.direction === 'qb-dn' ? 'Đà Nẵng' : 'Đồng Hới'}`;
            const displayPickup = stopInfo.pickupLabel;
            const displayDropoff = activeSegment
              ? activeSegment.destinationLabel
              : trip.dropoffPoint;

            return (
              <div
                key={trip.id}
                className="grid grid-cols-1 items-center gap-4 px-5 py-4 transition-colors hover:bg-stone-50/70 lg:grid-cols-12"
              >
                {/* Route & Time (No license plate shown on public schedule) */}
                <div className="lg:col-span-3">
                  <p className="text-base font-extrabold text-[#1c1917]">{displayTitle}</p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[#b91c1c]" aria-hidden="true" />
                    <strong className="text-sm text-[#1c1917]">{stopInfo.time}</strong>
                    {activeSegment ? (
                      <span className="text-gray-400">· {activeSegment.meta}</span>
                    ) : (
                      <span>→ ~{trip.arrivalEstimate}</span>
                    )}
                  </p>
                  {trip.pickupStops && trip.pickupStops.length > 1 && (
                    <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500">
                      {trip.pickupStops.map((s) => `${s.location} ${s.time}`).join(' · ')}
                    </p>
                  )}
                </div>

                {/* Pickup */}
                <div className="lg:col-span-2">
                  <span className="block text-[11px] font-bold text-gray-400 uppercase lg:hidden">
                    {t('Điểm đón', 'Pickup')}
                  </span>
                  <p className="flex items-start gap-1.5 text-sm font-semibold text-gray-800">
                    <MapPin
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b91c1c]"
                      aria-hidden="true"
                    />
                    <span>{displayPickup}</span>
                  </p>
                </div>

                {/* Dropoff */}
                <div className="lg:col-span-2">
                  <span className="block text-[11px] font-bold text-gray-400 uppercase lg:hidden">
                    {t('Điểm trả', 'Drop-off')}
                  </span>
                  <p className="text-sm text-gray-600">{displayDropoff}</p>
                </div>

                {/* Vehicle */}
                <div className="lg:col-span-2">
                  <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-[#991b1b]">
                    {trip.vehicle}
                  </span>
                </div>

                {/* Available Seats */}
                <div className="lg:col-span-1">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                      available > 5
                        ? 'bg-emerald-50 text-emerald-700'
                        : available > 0
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {available}/{trip.totalCabins}
                  </span>
                </div>

                {/* Exact Listed Price + Book CTA */}
                <div className="flex items-center justify-between gap-3 border-t border-stone-100 pt-3 lg:col-span-2 lg:justify-end lg:border-t-0 lg:pt-0">
                  <span className="text-lg font-black text-[#d97706] tabular-nums">
                    {formatVnd(displayPrice)}
                  </span>
                  <button
                    type="button"
                    disabled={available === 0 && settings.onlineBookingEnabled}
                    onClick={() =>
                      openBooking(
                        trip,
                        selectedDate,
                        activeSegment
                          ? {
                              origin: displayPickup,
                              destination: displayDropoff,
                              price: activeSegment.price,
                              routeLabel: activeSegment.routeLabel,
                              departureTime: stopInfo.time,
                            }
                          : originQuery.trim()
                            ? {
                                origin: stopInfo.pickupLabel,
                                destination: trip.dropoffPoint,
                                price: trip.price,
                                routeLabel: displayTitle,
                                departureTime: stopInfo.time,
                              }
                            : undefined,
                      )
                    }
                    className={`h-10 shrink-0 rounded-xl px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 ${
                      settings.onlineBookingEnabled
                        ? 'tl-btn-sky text-white'
                        : 'bg-amber-100 text-[#1c1917] hover:bg-amber-200'
                    }`}
                  >
                    {!settings.onlineBookingEnabled
                      ? t('Liên hệ đặt', 'Call to Book')
                      : available === 0
                        ? t('Hết chỗ', 'Full')
                        : t('Đặt vé', 'Book')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-[#fafaf9] pb-14">
      {/* Compact Header Banner */}
      <div className="tl-navy-gradient px-4 pt-8 pb-16 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-xs font-extrabold tracking-wider text-[#fbbf24] uppercase">
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
            {t('LỊCH TRÌNH & GIÁ VÉ NIÊM YẾT HẰNG NGÀY', 'DAILY SCHEDULES & LISTED FARES')}
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {t('Chọn Chuyến & Đặt Vé Trực Tuyến', 'Find Your Trip & Book Online')}
          </h1>
          <p className="mt-1.5 text-sm text-stone-300">
            {t(
              'Chọn điểm đi, điểm đến và ngày khởi hành để xem đúng giờ đón, số cabin trống và giá vé niêm yết.',
              'Select departure, destination, and travel date to view exact pickup times, available cabins, and fares.',
            )}
          </p>
        </div>
      </div>

      <div className="mx-auto -mt-10 max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Streamlined User-Friendly Filter Card */}
        <search>
          <div className="mb-6 rounded-3xl border border-stone-200 bg-white p-4 shadow-md sm:p-5">
            {/* Row 1: Smart Origin & Destination Selects + Swap + Date Picker */}
            <div className="grid grid-cols-1 items-end gap-3 lg:grid-cols-12">
              <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
                {/* Origin Select */}
                <div>
                  <label
                    htmlFor="schedule-origin-select"
                    className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-stone-500 uppercase"
                  >
                    {t('Điểm đi', 'Departure')}
                  </label>
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#b91c1c]"
                      aria-hidden="true"
                    />
                    <select
                      id="schedule-origin-select"
                      value={originQuery}
                      onChange={(e) => handleOriginChange(e.target.value)}
                      className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-stone-200 bg-stone-50/70 pr-8 pl-10 text-sm font-bold text-[#1c1917] transition-colors hover:border-stone-300 hover:bg-white focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                    >
                      <option value="">{t('Tất cả điểm đi', 'All departures')}</option>
                      {ORIGIN_GROUPS.map((grp) => (
                        <optgroup key={grp.label} label={grp.label}>
                          {grp.options.map((loc) => (
                            <option key={loc} value={loc}>
                              {loc}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Swap Button */}
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label={t('Đổi chiều điểm đi và điểm đến', 'Swap departure and destination')}
                  title={t('Đổi chiều', 'Swap')}
                  className="z-10 mx-auto -my-1.5 flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-[#991b1b] shadow-xs transition-transform hover:scale-110 hover:border-[#b91c1c] hover:bg-red-50 sm:absolute sm:top-[31px] sm:left-1/2 sm:my-0 sm:-translate-x-1/2"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {/* Destination Select */}
                <div>
                  <label
                    htmlFor="schedule-dest-select"
                    className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-stone-500 uppercase sm:pl-2"
                  >
                    {t('Điểm đến', 'Destination')}
                  </label>
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#d97706] sm:left-5"
                      aria-hidden="true"
                    />
                    <select
                      id="schedule-dest-select"
                      value={destQuery}
                      onChange={(e) => handleDestChange(e.target.value)}
                      className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-stone-200 bg-stone-50/70 pr-8 pl-10 text-sm font-bold text-[#1c1917] transition-colors hover:border-stone-300 hover:bg-white focus:border-[#b91c1c] focus:bg-white focus:outline-none sm:pl-11"
                    >
                      <option value="">{t('Tất cả điểm đến', 'All destinations')}</option>
                      {destinationGroups.map((grp) => (
                        <optgroup key={grp.label} label={grp.label}>
                          {grp.options.map((loc) => (
                            <option key={loc} value={loc}>
                              {loc}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Travel Date Picker + Today/Tomorrow Quick Switch */}
              <div className="lg:col-span-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold tracking-wide text-stone-500 uppercase">
                    {t('Ngày khởi hành', 'Departure date')}
                  </span>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedDate(todayIso)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors ${
                        selectedDate === todayIso
                          ? 'bg-[#b91c1c] text-white'
                          : 'bg-stone-100 text-stone-600 hover:bg-red-50 hover:text-[#991b1b]'
                      }`}
                    >
                      {t('Hôm nay', 'Today')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(tomorrowIso)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors ${
                        selectedDate === tomorrowIso
                          ? 'bg-[#b91c1c] text-white'
                          : 'bg-stone-100 text-stone-600 hover:bg-red-50 hover:text-[#991b1b]'
                      }`}
                    >
                      {t('Ngày mai', 'Tomorrow')}
                    </button>
                  </div>
                </div>
                <DatePickerField
                  id="schedule-date-picker"
                  label=""
                  compact
                  align="right"
                  value={selectedDate}
                  minDate={todayIso}
                  onChange={setSelectedDate}
                />
              </div>
            </div>

            {/* Row 2: Unified Direction + Time-of-Day Filter Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-stone-100 pt-3.5">
              {/* Direction Segmented Tabs */}
              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-stone-100 p-1">
                {(
                  [
                    { key: 'all', label: t('Tất cả chiều', 'All routes') },
                    { key: 'qb-dn', label: t('QB / QT → Đà Nẵng', 'QB / QT → Da Nang') },
                    { key: 'dn-qb', label: t('Đà Nẵng → QT / QB', 'Da Nang → QT / QB') },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setDirectionFilter(tab.key);
                      if (
                        activeSegment &&
                        tab.key !== 'all' &&
                        tab.key !== activeSegment.direction
                      ) {
                        setOriginQuery('');
                        setDestQuery('');
                      }
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      directionFilter === tab.key
                        ? 'bg-[#b91c1c] text-white shadow-xs'
                        : 'text-stone-600 hover:text-[#1c1917]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Time-of-Day Filter + Reset */}
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center gap-1 rounded-xl bg-stone-100 p-1">
                  <button
                    type="button"
                    onClick={() => setTimeSlot('all')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      timeSlot === 'all'
                        ? 'bg-white text-[#1c1917] shadow-xs'
                        : 'text-stone-500 hover:text-[#1c1917]'
                    }`}
                  >
                    {t('Mọi khung giờ', 'Any time')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimeSlot('day')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      timeSlot === 'day'
                        ? 'bg-white text-[#991b1b] shadow-xs'
                        : 'text-stone-500 hover:text-[#1c1917]'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5 text-[#d97706]" aria-hidden="true" />
                    <span>{t('Ban ngày', 'Day')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimeSlot('night')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      timeSlot === 'night'
                        ? 'bg-white text-[#991b1b] shadow-xs'
                        : 'text-stone-500 hover:text-[#1c1917]'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                    <span>{t('Buổi tối', 'Night')}</span>
                  </button>
                </div>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-[#991b1b] transition-colors hover:bg-red-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('Đặt lại', 'Reset')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Row 3: Context-Filtered 1-Tap Quick Fares (Always fully visible, never clipped) */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-extrabold text-stone-500 uppercase">
                <Tag className="h-3.5 w-3.5 text-[#d97706]" aria-hidden="true" />
                {t('Chọn nhanh:', 'Quick pick:')}
              </span>
              {visibleQuickRoutes.map((r) => {
                const isCurrent =
                  originQuery.trim().toLowerCase() === r.origin.toLowerCase() &&
                  destQuery.trim().toLowerCase() === r.destination.toLowerCase();
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => handleApplyQuickRoute(r.origin, r.destination)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-all ${
                      isCurrent
                        ? 'border-[#b91c1c] bg-[#b91c1c] text-white shadow-xs'
                        : 'border-stone-200 bg-stone-50 text-[#1c1917] hover:border-[#b91c1c] hover:bg-red-50/60'
                    }`}
                  >
                    <span>{r.origin}</span>
                    <ArrowRight className="h-3 w-3 opacity-70" aria-hidden="true" />
                    <span>{r.destination}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                        isCurrent ? 'bg-white/20 text-[#fbbf24]' : 'bg-white text-[#d97706]'
                      }`}
                    >
                      {Math.round(r.price / 1000)}k
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </search>

        {/* Online Booking Paused Banner */}
        {!settings.onlineBookingEnabled && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-[#1c1917] shadow-xs">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#d97706]" aria-hidden="true" />
              <div>
                <p className="font-extrabold">
                  {t(
                    'Đặt vé online trên web đang tạm ngưng',
                    'Online booking is temporarily paused',
                  )}
                </p>
                <p className="mt-0.5 text-xs text-gray-600">{settings.onlineBookingNotice}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`tel:${COMPANY_INFO.hotlineRaw}`}
                className="tl-btn-sky inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white"
              >
                <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t('Gọi đặt vé:', 'Call to book:')} {COMPANY_INFO.hotline}
                </span>
              </a>
            </div>
          </div>
        )}

        {/* Desktop Column Labels */}
        <div className="mb-3 hidden grid-cols-12 items-center rounded-2xl border border-stone-200/80 bg-white px-5 py-3 text-xs font-extrabold tracking-wide text-stone-500 uppercase lg:grid">
          <div className="col-span-3">{t('Tuyến xe & Giờ chạy', 'Route & Time')}</div>
          <div className="col-span-2">{t('Điểm đón', 'Pickup')}</div>
          <div className="col-span-2">{t('Điểm trả', 'Drop-off')}</div>
          <div className="col-span-2">{t('Loại xe', 'Vehicle')}</div>
          <div className="col-span-1">{t('Cabin', 'Seats')}</div>
          <div className="col-span-2 text-right">{t('Giá vé & Đặt vé', 'Fare & Book')}</div>
        </div>

        {/* Grouped Route Tables */}
        {qbToDn.length === 0 && dnToQb.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center">
            <p className="text-base font-extrabold text-[#1c1917]">
              {t(
                'Không tìm thấy chuyến xe phù hợp với bộ lọc hiện tại',
                'No trips matched your current filter',
              )}
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="tl-btn-sky mt-4 rounded-xl px-6 py-2.5 text-sm font-bold text-white"
            >
              {t('Xem toàn bộ lịch trình', 'View all schedules')}
            </button>
          </div>
        ) : (
          <>
            {renderGroupCard(
              activeSegment && activeSegment.direction === 'qb-dn'
                ? `${t('Tuyến', 'Route')} ${activeSegment.routeLabel}`
                : t('Tuyến Quảng Bình → Đà Nẵng', 'Quang Binh → Da Nang'),
              qbToDn,
            )}
            {renderGroupCard(
              activeSegment && activeSegment.direction === 'dn-qb'
                ? `${t('Tuyến', 'Route')} ${activeSegment.routeLabel}`
                : t('Tuyến Đà Nẵng → Quảng Bình', 'Da Nang → Quang Binh'),
              dnToQb,
            )}
          </>
        )}
      </div>
    </div>
  );
}
