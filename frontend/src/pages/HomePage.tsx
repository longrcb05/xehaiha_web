import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  Clock,
  ExternalLink,
  Layers,
  Star,
  Ticket,
} from 'lucide-react';
import {
  COMPANY_INFO,
  FEATURED_SERVICES,
  formatDateVi,
  formatVnd,
  getTodayIso,
  NEWS_ARTICLES,
  POPULAR_ROUTE_GROUPS,
  STOP_LOCATIONS,
  type PopularRouteGroup,
} from '../data/busData';
import { useBooking } from '../context/BookingContext';
import { useLanguage } from '../context/LanguageContext';
import { NewsModal } from '../components/NewsModal';
import { DatePickerField } from '../components/DatePickerField';
import { buildVexereBookingUrl } from '../utils/vexere';
import { api } from '../services/api';
import type { NewsArticle } from '../types';

interface RecentSearch {
  origin: string;
  destination: string;
  date: string;
}

const DEFAULT_RECENT_SEARCHES: RecentSearch[] = [
  { origin: 'Đồng Hới', destination: 'Đà Nẵng', date: getTodayIso() },
  { origin: 'Nhân Trạch', destination: 'Đà Nẵng', date: getTodayIso() },
];

export function HomePage() {
  const navigate = useNavigate();
  const { trips, openBooking } = useBooking();
  const { lang, t } = useLanguage();

  const [popularGroups, setPopularGroups] = useState<PopularRouteGroup[]>(POPULAR_ROUTE_GROUPS);
  const [articles, setArticles] = useState<NewsArticle[]>(NEWS_ARTICLES);
  const [tripType, setTripType] = useState<'one-way' | 'round-trip'>('one-way');
  const [origin, setOrigin] = useState<string>('Đồng Hới');
  const [destination, setDestination] = useState<string>('Đà Nẵng');
  const [travelDate, setTravelDate] = useState<string>(getTodayIso());
  const [returnDate, setReturnDate] = useState<string>('');
  const [ticketCount, setTicketCount] = useState<number>(1);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>(DEFAULT_RECENT_SEARCHES);

  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.getPopularRoutes(), api.getNews()])
      .then(([routesData, newsData]) => {
        if (!active) return;
        if (routesData.length > 0) setPopularGroups(routesData);
        if (newsData.length > 0) setArticles(newsData);
      })
      .catch(() => {
        // Keep local fallback when backend is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSwap = () => {
    setOrigin(destination);
    setDestination(origin);
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setRecentSearches((prev) => {
      const filtered = prev.filter(
        (item) => !(item.origin === origin && item.destination === destination),
      );
      return [{ origin, destination, date: travelDate }, ...filtered].slice(0, 4);
    });
    const direction = origin === 'Đà Nẵng' ? 'dn-qb' : 'qb-dn';
    const params = new URLSearchParams({
      direction,
      origin,
      destination,
      date: travelDate,
      tickets: String(ticketCount),
    });
    navigate(`/lichtrinh?${params.toString()}`);
  };

  const handleSelectPopularRow = (tripId: string) => {
    const found = trips.find((t) => t.id === tripId) ?? trips[0];
    if (found) openBooking(found, travelDate);
  };

  return (
    <div className="bg-white">
      {/* 1. OVERLAPPING HERO BANNER + SIGNATURE DOUBLE-FRAME BOOKING CARD */}
      <section className="mx-auto max-w-[1128px] px-4 pb-12">
        <div className="relative -mt-10 aspect-[2.75/1] w-full overflow-hidden rounded-2xl bg-[#1a0d0a] shadow-[0_10px_28px_rgba(0,0,0,0.2)] lg:-mt-[90px]">
          <img
            src="/images/hero-banner.jpg"
            alt={t(
              'Hải Hà Limousine — Đồng hành trên mọi nẻo đường · Quảng Bình Quan & Cầu Rồng Đà Nẵng',
              'Hai Ha Limousine — Accompanying you on every journey · Quang Binh Quan & Da Nang Dragon Bridge',
            )}
            fetchPriority="high"
            loading="eager"
            className="block h-full w-full object-cover object-[50%_60%]"
          />
        </div>

        {/* Booking Search Widget */}
        <search>
          <form
            onSubmit={handleSearch}
            aria-label={t('Tìm chuyến xe Hải Hà Limousine', 'Search Hai Ha Limousine trips')}
            className="tqd-booking-card relative mt-6 rounded-2xl px-5 pt-5 pb-11 sm:px-7 sm:pt-6 sm:pb-12"
          >
            {/* Row 1: One-way / Round-trip Radio Group */}
            <div
              className="flex items-center gap-6"
              role="radiogroup"
              aria-label={t('Loại hành trình', 'Trip type')}
            >
              <label className="inline-flex cursor-pointer items-center gap-2 text-[15px]">
                <input
                  type="radio"
                  name="tripType"
                  value="one-way"
                  checked={tripType === 'one-way'}
                  onChange={() => setTripType('one-way')}
                  className="h-4 w-4 accent-[#F5232D]"
                />
                <span
                  className={
                    tripType === 'one-way'
                      ? 'font-medium text-[#F5232D]'
                      : 'font-normal text-[#111111]'
                  }
                >
                  {t('Một chiều', 'One-way')}
                </span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-[15px]">
                <input
                  type="radio"
                  name="tripType"
                  value="round-trip"
                  checked={tripType === 'round-trip'}
                  onChange={() => setTripType('round-trip')}
                  className="h-4 w-4 accent-[#F5232D]"
                />
                <span
                  className={
                    tripType === 'round-trip'
                      ? 'font-medium text-[#F5232D]'
                      : 'font-normal text-[#111111]'
                  }
                >
                  {t('Khứ hồi', 'Round-trip')}
                </span>
              </label>
            </div>

            {/* Row 2: 2-Column Main Input Grid */}
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Left Half: Origin + Circular Swap Button + Destination */}
              <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="booking-origin"
                    className="mb-1.5 ml-1 block text-sm font-medium text-[#111111]"
                  >
                    {t('Điểm đi', 'Departure')}
                  </label>
                  <div className="relative">
                    <select
                      id="booking-origin"
                      name="origin"
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      className="h-16 w-full appearance-none rounded-lg border border-[#DDE2E8] bg-white px-4 text-base font-medium text-[#111111] transition-colors focus:border-[#F5232D] focus:ring-2 focus:ring-[#F5232D]/15 focus:outline-none sm:text-lg"
                    >
                      {STOP_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Floating Circular Swap Button */}
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label={t('Đổi điểm đi và điểm đến', 'Swap departure and destination')}
                  className="z-10 mx-auto -my-1 flex h-9 w-9 items-center justify-center rounded-full border border-[#DDE2E8] bg-white text-[#F5232D] shadow-sm transition-transform hover:scale-105 hover:border-[#F5232D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5232D] sm:absolute sm:top-[46px] sm:left-1/2 sm:my-0 sm:-translate-x-1/2"
                >
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <div>
                  <label
                    htmlFor="booking-destination"
                    className="mb-1.5 ml-1 block text-sm font-medium text-[#111111] sm:ml-4"
                  >
                    {t('Điểm đến', 'Destination')}
                  </label>
                  <div className="relative">
                    <select
                      id="booking-destination"
                      name="destination"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      className="h-16 w-full appearance-none rounded-lg border border-[#DDE2E8] bg-white px-4 text-base font-medium text-[#111111] transition-colors focus:border-[#F5232D] focus:ring-2 focus:ring-[#F5232D]/15 focus:outline-none sm:pl-6 sm:text-lg"
                    >
                      {STOP_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Half: ListView DatePicker (+ Return Date if round-trip) + Ticket Count */}
              <div
                className={`grid grid-cols-1 gap-3 ${
                  tripType === 'round-trip' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
              >
                <DatePickerField
                  id="booking-depart-date"
                  label={t('Ngày đi', 'Departure date')}
                  value={travelDate}
                  minDate={getTodayIso()}
                  showChevron={false}
                  onChange={(next) => {
                    setTravelDate(next);
                    if (returnDate && returnDate < next) setReturnDate(next);
                  }}
                />

                {tripType === 'round-trip' && (
                  <DatePickerField
                    id="booking-return-date"
                    label={t('Ngày về', 'Return date')}
                    value={returnDate}
                    minDate={travelDate || getTodayIso()}
                    placeholder={t('Thêm ngày về', 'Add return date')}
                    showChevron={false}
                    onChange={setReturnDate}
                  />
                )}

                <div>
                  <label
                    htmlFor="booking-ticket-count"
                    className="mb-1.5 ml-1 block text-sm font-medium text-[#111111]"
                  >
                    {t('Số vé', 'Tickets')}
                  </label>
                  <div className="relative">
                    <select
                      id="booking-ticket-count"
                      name="ticketCount"
                      value={ticketCount}
                      onChange={(e) => setTicketCount(Number(e.target.value))}
                      className="h-16 w-full appearance-none rounded-lg border border-[#DDE2E8] bg-white px-4 pr-11 text-base font-medium text-[#111111] transition-colors focus:border-[#F5232D] focus:ring-2 focus:ring-[#F5232D]/15 focus:outline-none sm:text-lg"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-3 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md bg-[#F3F4F6] text-[#637280]"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Row 3: Recent Searches + Direct Vexere / Zalo Quick Links */}
            <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="mb-2.5 text-sm font-normal text-[#111111]">
                  {t('Tìm kiếm gần đây', 'Recent searches')}
                </p>
                <div className="flex flex-wrap gap-3">
                  {recentSearches.map((item) => (
                    <button
                      key={`${item.origin}-${item.destination}-${item.date}`}
                      type="button"
                      onClick={() => {
                        setOrigin(item.origin);
                        setDestination(item.destination);
                        setTravelDate(item.date);
                      }}
                      className="rounded-lg border border-[#E5E7EB] bg-[#F7F7F7] px-4 py-2 text-left transition-colors hover:border-[#F5232D]/50 hover:bg-[#FFF7F5]"
                    >
                      <span className="block text-[15px] font-medium text-[#111111]">
                        {item.origin} - {item.destination}
                      </span>
                      <span className="block text-xs text-[#637280] tabular-nums">
                        {formatDateVi(item.date)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={buildVexereBookingUrl({
                    direction: origin === 'Đà Nẵng' ? 'dn-qb' : 'qb-dn',
                    travelDate,
                    lang,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FFCCC7] bg-[#FFF7F5] px-3.5 py-2 text-xs font-semibold text-[#D60B15] transition-colors hover:bg-[#F5232D] hover:text-white"
                >
                  <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                  <span>{t('Đặt ghế thật trên Vexere', 'Live Seats on Vexere')}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <a
                  href={COMPANY_INFO.zaloUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0068FF] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  <span>Zalo {COMPANY_INFO.hotline}</span>
                </a>
              </div>
            </div>

            {/* Floating Submit CTA Pill */}
            <div className="absolute -bottom-6 left-1/2 z-10 -translate-x-1/2">
              <button
                type="submit"
                className="h-12 min-w-[240px] rounded-full bg-[#F5232D] px-16 text-base font-medium text-white shadow-[0_6px_18px_rgba(245,35,45,0.35)] transition-all hover:bg-[#D60B15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5232D]"
              >
                {t('Tìm chuyến xe', 'Search Trips')}
              </button>
            </div>
          </form>
        </search>
      </section>

      {/* 2. DỊCH VỤ NỔI BẬT */}
      <section className="bg-white py-10">
        <div className="mx-auto max-w-[1128px] px-4">
          <h2 className="text-center text-[26px] leading-8 font-semibold tracking-tight text-[#D60B15] uppercase sm:text-[28px]">
            {t('DỊCH VỤ NỔI BẬT', 'FEATURED SERVICES')}
          </h2>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {FEATURED_SERVICES.map((service) => (
              <div
                key={service.id}
                className="group relative aspect-16/10 overflow-hidden rounded-xl bg-neutral-900 shadow-[0_4px_12px_rgba(0,0,0,0.1)]"
              >
                <img
                  src={service.image}
                  alt={service.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute right-4 bottom-3.5 left-4 text-white">
                  <p className="text-base font-semibold leading-snug">{service.title}</p>
                  <p className="mt-0.5 text-xs text-white/85">{service.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. TUYẾN PHỔ BIẾN */}
      <section className="w-full bg-[#FFF7F5] py-10">
        <div className="mx-auto max-w-[1128px] px-4">
          <div className="text-center">
            <h2 className="text-[26px] leading-8 font-semibold text-[#D60B15] uppercase sm:text-[28px]">
              {t('TUYẾN PHỔ BIẾN', 'POPULAR ROUTES')}
            </h2>
            <p className="mt-2 text-base font-normal text-[#4A4A4A]">
              {t('Được khách hàng tin tưởng và lựa chọn', 'Trusted and chosen by thousands of passengers')}
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            {popularGroups.map((group) => (
              <article
                key={group.id}
                className="tqd-card-shadow overflow-hidden rounded-2xl border border-[#ECECEC] bg-white"
              >
                <div className="relative h-[140px] w-full overflow-hidden bg-neutral-900">
                  <img
                    src={group.image}
                    alt={`${t('Tuyến xe từ', 'Routes from')} ${group.origin}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute right-4 bottom-3 left-4 text-white">
                    <span className="block text-sm font-normal text-white/90">
                      {t('Tuyến xe từ', 'Routes from')}
                    </span>
                    <h3 className="text-xl font-bold leading-tight">{group.origin}</h3>
                  </div>
                </div>

                <div className="divide-y divide-[#E5E7EB]">
                  {group.items.map((item) => (
                    <button
                      key={`${group.id}-${item.destination}`}
                      type="button"
                      onClick={() => handleSelectPopularRow(item.tripId)}
                      className="block w-full px-4 py-3.5 text-left transition-colors hover:bg-[#FFF7F5] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#F5232D]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-medium text-[#D60B15]">
                          {item.destination}
                        </span>
                        <span className="text-[15px] font-medium text-[#000000] tabular-nums">
                          {formatVnd(item.price)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[15px] font-normal text-[#637280]">{item.meta}</p>
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. ĐỒNG HÀNH CÙNG BẠN TRÊN MỌI HÀNH TRÌNH */}
      <section className="bg-white py-12">
        <div className="mx-auto max-w-[1128px] px-4">
          <div className="text-center">
            <h2 className="text-[26px] leading-8 font-semibold text-[#D60B15] uppercase sm:text-[28px]">
              {t(
                'ĐỒNG HÀNH CÙNG BẠN TRÊN MỌI HÀNH TRÌNH',
                'YOUR TRUSTED PARTNER ON EVERY ROAD',
              )}
            </h2>
            <p className="mt-2 text-base font-normal text-[#4A4A4A]">
              {t(
                'Đặt vé dễ dàng, lựa chọn đa dạng và trải nghiệm dịch vụ chất lượng trên mọi cung đường',
                'Easy booking, flexible schedules, and 5-star cabin comfort on every route',
              )}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-7">
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3EE] text-[#F57C00] ring-1 ring-[#FFE0D1]">
                  <Ticket className="h-8 w-8" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-2xl font-semibold text-[#000000] lg:text-[28px] lg:leading-9">
                    {t('Dễ dàng đặt vé', 'Effortless Booking')}
                  </h3>
                  <p className="mt-1 text-base leading-6 text-[#637280]">
                    {t(
                      'Đặt vé và trải nghiệm các dịch vụ của Hải Hà Limousine chỉ với vài thao tác đơn giản, chọn trực tiếp cabin yêu thích.',
                      'Book your Hai Ha Limousine journey in just a few clicks and pick your preferred private cabin.',
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3EE] text-[#F57C00] ring-1 ring-[#FFE0D1]">
                  <Layers className="h-8 w-8" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-2xl font-semibold text-[#000000] lg:text-[28px] lg:leading-9">
                    {t('Dịch vụ đa dạng', 'Premium Amenities')}
                  </h3>
                  <p className="mt-1 text-base leading-6 text-[#637280]">
                    {t(
                      'Phục vụ mọi nhu cầu di chuyển của bạn với 24 phòng nằm riêng tư, trung chuyển miễn phí nội thành Đồng Hới và Đà Nẵng.',
                      '24 private sleeper cabins with massage seats, personal LCD screens, and complimentary city shuttle pickup.',
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3EE] text-[#F57C00] ring-1 ring-[#FFE0D1]">
                  <Clock className="h-8 w-8" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-2xl font-semibold text-[#000000] lg:text-[28px] lg:leading-9">
                    {t('Thuận tiện và nhanh chóng', 'Punctual & Reliable')}
                  </h3>
                  <p className="mt-1 text-base leading-6 text-[#637280]">
                    {t(
                      'Hải Hà Limousine sẽ đưa bạn đi mọi nơi mọi lúc bạn muốn với lịch trình đúng giờ và chất lượng dịch vụ tốt nhất.',
                      'Strict departure schedules with zero roadside pickups for a smooth, timely journey every day.',
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-center">
              <svg
                viewBox="0 0 440 280"
                className="h-auto w-full max-w-[420px]"
                role="img"
                aria-label={t(
                  'Minh họa hành trình du lịch cùng Hải Hà Limousine',
                  'Hai Ha Limousine journey illustration',
                )}
              >
                <ellipse cx="220" cy="145" rx="185" ry="118" fill="#EEF3FA" />
                <circle cx="325" cy="72" r="24" fill="#FFD166" />
                <path d="M55 215L145 105L225 215H55Z" fill="#B8C7DC" />
                <path d="M165 215L265 88L375 215H165Z" fill="#9BB0CC" />
                <path d="M35 230C115 170 295 165 405 230V245H35V230Z" fill="#2BB673" />
                <path d="M35 238C155 200 285 200 405 238V248H35V238Z" fill="#1F9A5F" />
                <path
                  d="M175 248C195 220 250 212 245 190C241 174 218 175 224 162"
                  stroke="#FFFFFF"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.9"
                />
                <g transform="translate(155, 165)">
                  <rect x="0" y="10" width="132" height="44" rx="10" fill="#D60B15" />
                  <rect x="10" y="17" width="24" height="16" rx="3" fill="#FFF7F5" />
                  <rect x="39" y="17" width="24" height="16" rx="3" fill="#FFF7F5" />
                  <rect x="68" y="17" width="24" height="16" rx="3" fill="#FFF7F5" />
                  <path d="M97 17H118C122 17 125 20 125 24V33H97V17Z" fill="#FFE0D1" />
                  <rect x="0" y="42" width="132" height="5" fill="#F5C642" />
                  <circle cx="28" cy="54" r="10" fill="#1F2937" />
                  <circle cx="28" cy="54" r="4" fill="#E5E7EB" />
                  <circle cx="104" cy="54" r="10" fill="#1F2937" />
                  <circle cx="104" cy="54" r="4" fill="#E5E7EB" />
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* 5. TIN TỨC MỚI */}
      <section className="w-full border-b border-[#F3E5E2] bg-[#FFF7F5] py-10">
        <div className="mx-auto max-w-[1128px] px-4">
          <div className="text-center">
            <h2 className="text-[26px] leading-8 font-semibold text-[#D60B15] uppercase sm:text-[28px]">
              {t('TIN TỨC MỚI', 'LATEST NEWS')}
            </h2>
            <p className="mt-2 text-base font-normal text-[#4A4A4A]">
              {t('Được khách hàng tin tưởng và lựa chọn', 'Updates, promotions, and travel announcements')}
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            {articles.map((article) => (
              <article
                key={article.id}
                className="tqd-card-shadow group flex flex-col overflow-hidden rounded-2xl border border-[#ECECEC] bg-white transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="relative h-48 overflow-hidden bg-neutral-900">
                  <img
                    src={article.image}
                    alt={article.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-[#F5232D] px-3 py-1 text-xs font-medium text-white">
                    {article.category}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="line-clamp-2 text-base font-semibold leading-snug text-[#111111] transition-colors group-hover:text-[#D60B15]">
                    {article.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 flex-1 text-sm text-[#637280]">
                    {article.excerpt}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-[#F3F4F6] pt-3 text-xs">
                    <span className="inline-flex items-center gap-1 text-[#637280]">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {article.date}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedArticle(article)}
                      className="font-semibold text-[#D60B15] hover:underline"
                    >
                      {t('Xem chi tiết →', 'Read more →')}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <NewsModal article={selectedArticle} onClose={() => setSelectedArticle(null)} />
    </div>
  );
}
