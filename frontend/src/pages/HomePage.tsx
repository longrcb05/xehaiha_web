import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Bus,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  Luggage,
  MapPin,
  Newspaper,
  PhoneCall,
  RefreshCcw,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Zap,
} from 'lucide-react';
import {
  addDaysIso,
  COMPANY_INFO,
  detectRouteZone,
  formatDateVi,
  formatVnd,
  getTodayIso,
  isTripDeparted,
  NEWS_ARTICLES,
  POPULAR_ROUTE_GROUPS,
  resolveSegmentPricing,
  resolveStopTimeForTrip,
  STOP_LOCATIONS,
  type PopularRouteGroup,
} from '../data/busData';
import { useBooking } from '../context/BookingContext';
import { useLanguage } from '../context/LanguageContext';
import { NewsModal } from '../components/NewsModal';
import { DatePickerField } from '../components/DatePickerField';
import { api } from '../services/api';
import type { NewsArticle } from '../types';

const HERO_BACKDROPS = [
  {
    src: '/images/hero-banner.jpg',
    alt: 'Hải Hà Limousine — Quảng Bình Quan & Cầu Rồng Đà Nẵng',
  },
  {
    src: '/images/avata6.jpg',
    alt: 'Ngoại thất xe Hải Hà Limousine 24 Cabin góc 3/4 trái',
  },
  {
    src: '/images/avata7.jpg',
    alt: 'Ngoại thất xe Hải Hà Limousine 24 Cabin góc 3/4 phải',
  },
  {
    src: '/images/avata8.jpg',
    alt: 'Toàn thân xe Hải Hà Limousine Mobihome tuyến Quảng Bình – Đà Nẵng',
  },
];

interface CarouselRouteCard {
  key: string;
  origin: string;
  destination: string;
  meta: string;
  price: number;
  tripId: string;
  image: string;
  departures: string;
}

export function HomePage() {
  const navigate = useNavigate();
  const { trips, settings, openBooking } = useBooking();
  const { t } = useLanguage();

  const [popularGroups, setPopularGroups] = useState<PopularRouteGroup[]>(POPULAR_ROUTE_GROUPS);
  const [articles, setArticles] = useState<NewsArticle[]>(NEWS_ARTICLES);
  const [heroIdx, setHeroIdx] = useState(0);

  const [tripType, setTripType] = useState<'one-way' | 'round-trip'>('one-way');
  const [origin, setOrigin] = useState<string>('Đồng Hới');
  const [destination, setDestination] = useState<string>('Đà Nẵng');
  const [travelDate, setTravelDate] = useState<string>(getTodayIso());
  const [returnDate, setReturnDate] = useState<string>('');

  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const carouselRef = useRef<HTMLDivElement>(null);

  // Live 30s clock tick so featured routes on HomePage hide departed times/routes automatically
  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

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

  // Gentle auto-crossfade for hero slider (respects reduced motion)
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_BACKDROPS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  // Dynamically compute featured route cards based on available non-departed times for `travelDate`
  const { carouselCards, hiddenCarouselCount } = useMemo(() => {
    const exteriorImages = [
      '/images/avata6.jpg',
      '/images/avata7.jpg',
      '/images/avata8.jpg',
      '/images/hero-banner.jpg',
    ];
    const nowDate = new Date(nowTs);
    let counter = 0;
    let hiddenCount = 0;
    const list: CarouselRouteCard[] = [];

    for (const group of popularGroups) {
      for (const item of group.items) {
        const img = exteriorImages[counter % exteriorImages.length];
        counter += 1;

        const baseTrip = trips.find((tr) => tr.id === item.tripId) ?? trips[0];
        const seg = resolveSegmentPricing(group.origin, item.destination);
        const dir = seg?.direction ?? baseTrip?.direction ?? 'qb-dn';
        const dirTrips = trips.filter((tr) => tr.direction === dir);

        const upcomingLabels: string[] = [];
        let firstUpcomingTripId = item.tripId;
        let foundFirst = false;

        for (const tr of dirTrips) {
          if (group.origin === 'Quảng Trị') {
            const qtStops = (tr.pickupStops ?? []).filter(
              (s) => s.location === 'Hồ Xá' || s.location === 'Đông Hà',
            );
            const activeQt = qtStops.filter((s) => !isTripDeparted(travelDate, s.time, nowDate));
            if (activeQt.length > 0) {
              if (!foundFirst) {
                firstUpcomingTripId = tr.id;
                foundFirst = true;
              }
              for (const s of activeQt) {
                upcomingLabels.push(`${s.time} (${s.location})`);
              }
            }
          } else {
            const stop = resolveStopTimeForTrip(tr, group.origin, travelDate, nowDate);
            if (!isTripDeparted(travelDate, stop.time, nowDate)) {
              if (!foundFirst) {
                firstUpcomingTripId = tr.id;
                foundFirst = true;
              }
              upcomingLabels.push(stop.time);
            }
          }
        }

        if (upcomingLabels.length === 0) {
          hiddenCount += 1;
          continue;
        }

        list.push({
          key: `${group.id}-${item.destination}`,
          origin: group.origin,
          destination: item.destination,
          meta: item.meta,
          price: item.price,
          tripId: firstUpcomingTripId,
          image: img,
          departures: upcomingLabels.join(' · '),
        });
      }
    }

    return { carouselCards: list, hiddenCarouselCount: hiddenCount };
  }, [popularGroups, trips, travelDate, nowTs]);

  const handleOriginChange = (nextOrigin: string) => {
    setOrigin(nextOrigin);
    const oZone = detectRouteZone(nextOrigin);
    const dZone = detectRouteZone(destination);
    if (
      oZone &&
      dZone &&
      (oZone === dZone ||
        ((oZone === 'qb' || oZone === 'qt') && (dZone === 'qb' || dZone === 'qt')) ||
        ((oZone === 'dn' || oZone === 'hue') && (dZone === 'dn' || dZone === 'hue')))
    ) {
      setDestination(oZone === 'qb' || oZone === 'qt' ? 'Đà Nẵng' : 'Đồng Hới');
    }
  };

  const handleDestinationChange = (nextDest: string) => {
    setDestination(nextDest);
    const oZone = detectRouteZone(origin);
    const dZone = detectRouteZone(nextDest);
    if (
      oZone &&
      dZone &&
      (oZone === dZone ||
        ((oZone === 'qb' || oZone === 'qt') && (dZone === 'qb' || dZone === 'qt')) ||
        ((oZone === 'dn' || oZone === 'hue') && (dZone === 'dn' || dZone === 'hue')))
    ) {
      setOrigin(dZone === 'dn' || dZone === 'hue' ? 'Đồng Hới' : 'Đà Nẵng');
    }
  };

  const handleSwap = () => {
    setOrigin(destination);
    setDestination(origin);
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const segment = resolveSegmentPricing(origin, destination);
    const direction = segment ? segment.direction : origin === 'Đà Nẵng' ? 'dn-qb' : 'qb-dn';
    const params = new URLSearchParams({
      direction,
      origin,
      destination,
      date: travelDate,
    });
    if (tripType === 'round-trip' && returnDate) {
      params.set('returnDate', returnDate);
    }
    navigate(`/lichtrinh?${params.toString()}`);
  };

  const handleSelectRoute = (card: CarouselRouteCard) => {
    const primary = trips.find((item) => item.id === card.tripId) ?? trips[0];
    if (!primary) return;

    // Pick the first non-departed trip in the same direction for travelDate; if all departed today, default to tomorrow
    const sameDirectionTrips = trips.filter((item) => item.direction === primary.direction);
    const orderedCandidates = [
      primary,
      ...sameDirectionTrips.filter((item) => item.id !== primary.id),
    ];

    let chosenTrip = primary;
    let chosenDate = travelDate;
    let chosenStop = resolveStopTimeForTrip(primary, card.origin);

    const upcomingToday = orderedCandidates.find((candidate) => {
      const stop = resolveStopTimeForTrip(candidate, card.origin);
      return !isTripDeparted(travelDate, stop.time);
    });

    if (upcomingToday) {
      chosenTrip = upcomingToday;
      chosenStop = resolveStopTimeForTrip(upcomingToday, card.origin);
    } else if (travelDate <= getTodayIso()) {
      chosenDate = addDaysIso(getTodayIso(), 1);
      chosenTrip = primary;
      chosenStop = resolveStopTimeForTrip(primary, card.origin);
    }

    openBooking(chosenTrip, chosenDate, {
      origin: chosenStop.pickupLabel || card.origin,
      destination: card.destination,
      price: card.price,
      routeLabel: `${card.origin} → ${card.destination}`,
      departureTime: chosenStop.time,
    });
  };

  const scrollCarousel = (dir: -1 | 1) => {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 352, behavior: 'smooth' });
  };

  const trustBadges = [
    {
      anim: 'badge-anim-1',
      icon: Zap,
      label: t('Đặt vé siêu nhanh', 'Instant booking'),
    },
    {
      anim: 'badge-anim-2',
      icon: Headphones,
      label: t('Hỗ trợ 24/7', '24/7 support'),
    },
    {
      anim: 'badge-anim-3',
      icon: Clock,
      label: t('Khởi hành đúng giờ', 'On-time departures'),
    },
    {
      anim: 'badge-anim-4',
      icon: Bus,
      label: t('Trung chuyển TP. Đồng Hới', 'Dong Hoi shuttle'),
    },
    {
      anim: 'badge-anim-5',
      icon: Ticket,
      label: t('Xuất vé điện tử', 'Instant E-ticket'),
    },
  ];

  const policyCards = [
    {
      title: t('Quy Định Đặt & Đổi Chuyến', 'Ticket & Schedule Policy'),
      desc: t(
        'Vé đã đặt không hoàn trả dưới mọi hình thức; hỗ trợ tư vấn đổi giờ chạy qua tổng đài 0905.619.619.',
        'Booked tickets are non-refundable; call 0905.619.619 for schedule assistance prior to departure.',
      ),
      icon: RefreshCcw,
      tileClass: 'bg-red-50 text-[#991b1b]',
      linkClass: 'text-[#b91c1c]',
      to: '/lienhe',
    },
    {
      title: t('Quy Định Hành Lý', 'Luggage Policy'),
      desc: t(
        'Miễn phí hành lý tiêu chuẩn; tiền bạc, tư trang giá trị cao quý khách tự bảo quản, không bỏ chung hành lý.',
        'Complimentary standard luggage; please keep cash and valuables with you rather than in checked bags.',
      ),
      icon: Luggage,
      tileClass: 'bg-amber-50 text-[#d97706]',
      linkClass: 'text-[#d97706]',
      to: '/lienhe',
    },
    {
      title: t('Cam Kết Khởi Hành', 'On-Time Guarantee'),
      desc: t(
        'Cam kết xuất bến đúng giờ niêm yết, tuyệt đối không nhồi nhét hay bắt khách dọc đường.',
        'Strict departure punctuality with zero overcrowding and zero unscheduled roadside pickups.',
      ),
      icon: ShieldCheck,
      tileClass: 'bg-emerald-50 text-emerald-600',
      linkClass: 'text-emerald-600',
      to: '/ve-chung-toi',
    },
    {
      title: t('Hỗ Trợ Khách Hàng', '24/7 Customer Care'),
      desc: t(
        'Tổng đài viên phục vụ 24/7 kể cả Lễ, Tết và hỗ trợ xe trung chuyển đón trả tại TP. Đồng Hới.',
        'Dedicated support team running 24/7 including holidays plus free shuttle pickup in Dong Hoi City.',
      ),
      icon: Headphones,
      tileClass: 'bg-rose-50 text-rose-600',
      linkClass: 'text-rose-600',
      to: '/lienhe',
    },
  ];

  return (
    <div className="bg-[#fafaf9]">
      {/* 1. FULL-BLEED FLEET HERO SLIDER + FROSTED GLASS FLOATING SEARCH CARD */}
      <section className="relative flex min-h-[540px] items-center justify-center overflow-x-clip bg-[#1c191b] py-14 sm:min-h-[600px] sm:py-20">
        {/* Crossfading Full-Bleed Background Slides */}
        {HERO_BACKDROPS.map((slide, idx) => (
          <img
            key={slide.src}
            src={slide.src}
            alt={slide.alt}
            fetchPriority={idx === 0 ? 'high' : 'auto'}
            loading={idx === 0 ? 'eager' : 'lazy'}
            className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ${
              idx === heroIdx ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        {/* Soft Navy Scrim for Legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#1c191b]/55 via-[#1c191b]/40 to-[#1c191b]/70"
        />

        {/* Centered Headline + Floating Glass Search Card */}
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-7 text-center text-white">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 py-1.5 text-xs font-extrabold tracking-wider text-[#fbbf24] uppercase backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t(
                'HẢI HÀ LIMOUSINE · 24 CABIN VIP QUẢNG BÌNH – ĐÀ NẴNG',
                'HAI HA LIMOUSINE · 24 VIP CABINS QUANG BINH – DA NANG',
              )}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-4xl lg:text-[42px]">
              {t('Tận Tâm Trên Mọi Hành Trình', 'Dedicated On Every Journey')}
            </h1>
            <p className="mx-auto mt-2 max-w-2xl text-sm font-medium text-stone-200 sm:text-base">
              {t(
                'Đặt vé trực tuyến nhanh chóng, chọn đúng cabin phòng nằm yêu thích và có xe trung chuyển đón trả tại TP. Đồng Hới.',
                'Book online in seconds, pick your private sleeper cabin, and enjoy complimentary shuttle pickup in Dong Hoi City.',
              )}
            </p>
          </div>

          <search>
            <form
              onSubmit={handleSearch}
              aria-label={t('Tìm vé xe Hải Hà Limousine', 'Search Hai Ha Limousine tickets')}
              className="rounded-3xl border border-stone-200/80 bg-white/95 p-5 shadow-[0_24px_60px_rgba(28,25,27,0.3)] backdrop-blur-xl sm:p-7 lg:p-8"
            >
              {/* Online Booking Paused Alert inside Hero Search Card */}
              {!settings.onlineBookingEnabled && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/95 px-4 py-2.5 text-xs text-[#1c1917]">
                  <span className="inline-flex items-center gap-2 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#d97706]" aria-hidden="true" />
                    <span>{settings.onlineBookingNotice}</span>
                  </span>
                  <a
                    href={`tel:${COMPANY_INFO.hotlineRaw}`}
                    className="rounded-full bg-[#1c191b] px-3 py-1 text-[11px] font-extrabold text-[#fbbf24] tabular-nums"
                  >
                    {COMPANY_INFO.hotline}
                  </a>
                </div>
              )}

              {/* Top Row: One-way / Round-trip Radio + Zalo Support Link */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                <div
                  className="flex flex-wrap items-center gap-5"
                  role="radiogroup"
                  aria-label={t('Loại vé', 'Trip type')}
                >
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold">
                    <input
                      type="radio"
                      name="tripType"
                      value="one-way"
                      checked={tripType === 'one-way'}
                      onChange={() => setTripType('one-way')}
                      className="h-4 w-4 accent-[#b91c1c]"
                    />
                    <span className={tripType === 'one-way' ? 'text-[#b91c1c]' : 'text-gray-600'}>
                      {t('Một chiều', 'One-way')}
                    </span>
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold">
                    <input
                      type="radio"
                      name="tripType"
                      value="round-trip"
                      checked={tripType === 'round-trip'}
                      onChange={() => setTripType('round-trip')}
                      className="h-4 w-4 accent-[#b91c1c]"
                    />
                    <span className={tripType === 'round-trip' ? 'text-[#b91c1c]' : 'text-gray-600'}>
                      {t('Khứ hồi', 'Round-trip')}
                    </span>
                  </label>
                </div>

                <a
                  href={`tel:${COMPANY_INFO.hotlineRaw}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-[#991b1b] transition-colors hover:bg-[#b91c1c] hover:text-white"
                >
                  <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {t('Đặt vé:', 'Book by phone:')} {COMPANY_INFO.hotline}
                  </span>
                </a>
              </div>

              {/* Middle 12-Col Input Row */}
              <div className="mt-5 grid grid-cols-1 items-end gap-3.5 lg:grid-cols-12">
                {/* Origin + Swap + Destination */}
                <div
                  className={`relative grid grid-cols-1 gap-3.5 sm:grid-cols-2 ${
                    tripType === 'round-trip' ? 'lg:col-span-5' : 'lg:col-span-6'
                  }`}
                >
                  <div>
                    <label
                      htmlFor="hero-origin"
                      className="mb-1.5 ml-1 block text-[11px] font-extrabold tracking-wider text-gray-500 uppercase"
                    >
                      {t('Nơi đi', 'Departure')}
                    </label>
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#b91c1c]"
                        aria-hidden="true"
                      />
                      <select
                        id="hero-origin"
                        name="origin"
                        value={origin}
                        onChange={(e) => handleOriginChange(e.target.value)}
                        className="h-[60px] w-full appearance-none rounded-2xl border border-gray-200 bg-gray-50/70 pr-4 pl-10 text-[15px] font-bold text-[#1c1917] transition-all hover:border-stone-300 hover:bg-white focus:border-[#b91c1c] focus:bg-white focus:ring-2 focus:ring-[#b91c1c]/20 focus:outline-none"
                      >
                        {STOP_LOCATIONS.map((loc) => (
                          <option key={loc} value={loc}>
                            {loc}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Circular Swap Button */}
                  <button
                    type="button"
                    onClick={handleSwap}
                    aria-label={t('Đổi nơi đi và nơi đến', 'Swap departure and destination')}
                    className="z-10 mx-auto -my-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-stone-200 bg-white text-[#991b1b] shadow-md transition-transform hover:scale-110 hover:border-[#b91c1c] hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c] sm:absolute sm:top-[36px] sm:left-1/2 sm:my-0 sm:-translate-x-1/2"
                  >
                    <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <div>
                    <label
                      htmlFor="hero-destination"
                      className="mb-1.5 ml-1 block text-[11px] font-extrabold tracking-wider text-gray-500 uppercase sm:ml-4"
                    >
                      {t('Nơi đến', 'Destination')}
                    </label>
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#d97706] sm:left-5"
                        aria-hidden="true"
                      />
                      <select
                        id="hero-destination"
                        name="destination"
                        value={destination}
                        onChange={(e) => handleDestinationChange(e.target.value)}
                        className="h-[60px] w-full appearance-none rounded-2xl border border-gray-200 bg-gray-50/70 pr-4 pl-10 text-[15px] font-bold text-[#1c1917] transition-all hover:border-stone-300 hover:bg-white focus:border-[#b91c1c] focus:bg-white focus:ring-2 focus:ring-[#b91c1c]/20 focus:outline-none sm:pl-11"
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

                {/* Departure Date (ListView DatePickerField) */}
                <div className={tripType === 'round-trip' ? 'lg:col-span-2' : 'lg:col-span-3'}>
                  <DatePickerField
                    id="hero-depart-date"
                    label={t('Ngày đi', 'Departure date')}
                    variant="hero"
                    value={travelDate}
                    minDate={getTodayIso()}
                    showChevron={false}
                    onChange={(next) => {
                      setTravelDate(next);
                      if (returnDate && returnDate < next) setReturnDate(next);
                    }}
                  />
                </div>

                {/* Optional Return Date */}
                {tripType === 'round-trip' && (
                  <div className="lg:col-span-2">
                    <DatePickerField
                      id="hero-return-date"
                      label={t('Ngày về', 'Return date')}
                      variant="hero"
                      align="right"
                      value={returnDate}
                      minDate={travelDate || getTodayIso()}
                      placeholder={t('Chọn ngày về', 'Return date')}
                      showChevron={false}
                      onChange={setReturnDate}
                    />
                  </div>
                )}

                {/* Search Submit CTA */}
                <div className="lg:col-span-3">
                  <button
                    type="submit"
                    className="tl-btn-sky flex h-[60px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-base font-extrabold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c]"
                  >
                    <Search className="h-5 w-5" aria-hidden="true" />
                    <span>{t('Tìm vé xe', 'Search Tickets')}</span>
                  </button>
                </div>
              </div>

              {/* Bottom Row: 5 Staggered-Glow Trust Pills */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-gray-100 pt-4 sm:gap-2.5">
                {trustBadges.map((badge) => {
                  const Icon = badge.icon;
                  return (
                    <span
                      key={badge.label}
                      className={`${badge.anim} inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-gray-700`}
                    >
                      <Icon className="h-3.5 w-3.5 text-[#b91c1c]" aria-hidden="true" />
                      <span>{badge.label}</span>
                    </span>
                  );
                })}
              </div>
            </form>
          </search>

          {/* Subtle Slide Indicators */}
          <div className="mt-5 flex justify-center gap-2">
            {HERO_BACKDROPS.map((slide, idx) => (
              <button
                key={slide.src}
                type="button"
                aria-label={`Ảnh nền ${idx + 1}`}
                onClick={() => setHeroIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === heroIdx ? 'w-7 bg-[#fbbf24]' : 'w-2 bg-white/45 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 2. DỊCH VỤ NỔI BẬT STRIP */}
      <section className="mx-auto max-w-7xl px-4 pt-12 pb-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fbbf24] px-4 py-1.5 text-xs font-black tracking-wide text-[#1c1917] uppercase shadow-xs">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t('DỊCH VỤ NỔI BẬT', 'HIGHLIGHTS')}
          </span>
          <h2 className="text-xl font-extrabold text-[#1c1917] sm:text-2xl">
            {t('dành riêng cho khách hàng Hải Hà', 'exclusively for Hai Ha passengers')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Card 1: Hotline Direct Booking */}
          <a
            href={`tel:${COMPANY_INFO.hotlineRaw}`}
            className="deal-card-highlight flex items-center justify-between gap-4 rounded-2xl p-5"
          >
            <div className="min-w-0 space-y-1.5">
              <span className="inline-block rounded-full bg-red-50 px-3 py-0.5 text-[11px] font-extrabold text-[#991b1b] uppercase">
                {t('TỔNG ĐÀI ĐẶT VÉ', 'BOOKING HOTLINE')}
              </span>
              <h3 className="text-lg font-extrabold text-[#1c1917] tabular-nums">
                {t('Gọi Đặt Vé 0905.619.619', 'Call 0905.619.619 to Book')}
              </h3>
              <p className="text-xs leading-relaxed text-gray-600">
                {t(
                  'Đặt vé qua điện thoại duy nhất qua số 0905.619.619 (kênh Zalo chỉ tiếp nhận phản ánh & CSKH).',
                  'Book by phone exclusively via 0905.619.619 (Zalo is for feedback & customer care only).',
                )}
              </p>
            </div>
            <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-[#991b1b]">
              <PhoneCall className="h-6 w-6" aria-hidden="true" />
            </span>
          </a>

          {/* Card 2: 24 VIP Cabins */}
          <Link
            to="/lichtrinh"
            className="deal-card-highlight flex items-center justify-between gap-4 rounded-2xl p-5"
          >
            <div className="min-w-0 space-y-1.5">
              <span className="inline-block rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-extrabold text-amber-800 uppercase">
                {t('CABIN VIP 24 CHỖ', '24 VIP CABINS')}
              </span>
              <h3 className="text-lg font-extrabold text-[#1c1917]">
                {t('Phòng Nằm Riêng Tư 5 Sao', '5-Star Private Cabins')}
              </h3>
              <p className="text-xs leading-relaxed text-gray-600">
                {t(
                  'Rèm che kín đáo, ghế massage êm ái, màn hình LCD giải trí, cổng sạc USB và Wi-Fi tốc độ cao.',
                  'Privacy curtains, massage seats, personal LCD screen, USB charging, and high-speed Wi-Fi.',
                )}
              </p>
            </div>
            <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-[#d97706]">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </span>
          </Link>

          {/* Card 3: Free Shuttle in Dong Hoi City Only */}
          <Link
            to="/lichtrinh"
            className="deal-card-highlight flex items-center justify-between gap-4 rounded-2xl p-5"
          >
            <div className="min-w-0 space-y-1.5">
              <span className="inline-block rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-extrabold text-emerald-700 uppercase">
                {t('TRUNG CHUYỂN ĐỒNG HỚI', 'DONG HOI SHUTTLE')}
              </span>
              <h3 className="text-lg font-extrabold text-[#1c1917]">
                {t('Đưa Đón Tận Nơi TP. Đồng Hới', 'Dong Hoi City Pickup')}
              </h3>
              <p className="text-xs leading-relaxed text-gray-600">
                {t(
                  'Có xe trung chuyển đón trả tận nơi miễn phí trong khu vực nội thành TP. Đồng Hới.',
                  'Complimentary door-to-door shuttle pickup & drop-off available within Dong Hoi City.',
                )}
              </p>
            </div>
            <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
              <Bus className="h-6 w-6" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      {/* 3. CÁC TUYẾN XE NỔI BẬT CAROUSEL */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-[#991b1b]">
              <Route className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-2xl font-extrabold text-[#1c1917] sm:text-3xl">
                {t('Các Tuyến Xe Nổi Bật', 'Featured Bus Routes')}
              </h2>
              <p className="text-sm text-gray-500">
                {t(
                  'Giá vé niêm yết minh bạch · Khởi hành nhiều chuyến mỗi ngày',
                  'Transparent listed fares · Multiple daily departures',
                )}
              </p>
            </div>
          </div>

          {/* Circular Carousel Prev / Next Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label={t('Xem tuyến trước', 'Previous routes')}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-xs transition-colors hover:border-[#b91c1c] hover:bg-red-50 hover:text-[#991b1b]"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label={t('Xem tuyến tiếp theo', 'Next routes')}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-xs transition-colors hover:border-[#b91c1c] hover:bg-red-50 hover:text-[#991b1b]"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Notice when some/all featured routes on selected date have already departed */}
        {hiddenCarouselCount > 0 && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-600 shadow-xs">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Clock className="h-4 w-4 shrink-0 text-[#b91c1c]" aria-hidden="true" />
              <span>
                {t(
                  `Đã tạm ẩn ${hiddenCarouselCount} tuyến ngày ${formatDateVi(travelDate)} đã quá giờ khởi hành để tránh đặt nhầm.`,
                  `Temporarily hid ${hiddenCarouselCount} departed route(s) on ${formatDateVi(travelDate)} to prevent booking mistakes.`,
                )}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setTravelDate(addDaysIso(travelDate, 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-[#991b1b] transition-colors hover:bg-red-100"
            >
              <span>
                {t(
                  `Xem lịch ngày ${formatDateVi(addDaysIso(travelDate, 1))}`,
                  `View ${formatDateVi(addDaysIso(travelDate, 1))}`,
                )}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Horizontal Scroll-Snap Route Cards */}
        {carouselCards.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-8 text-center">
            <Clock className="mx-auto mb-2.5 h-8 w-8 text-[#b91c1c]" aria-hidden="true" />
            <p className="text-base font-extrabold text-[#1c1917]">
              {t(
                `Tất cả các chuyến trong ngày ${formatDateVi(travelDate)} đã quá giờ khởi hành`,
                `All routes on ${formatDateVi(travelDate)} have already departed`,
              )}
            </p>
            <button
              type="button"
              onClick={() => setTravelDate(addDaysIso(travelDate, 1))}
              className="tl-btn-sky mt-4 inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
            >
              <span>
                {t(
                  `Xem các tuyến ngày ${formatDateVi(addDaysIso(travelDate, 1))}`,
                  `View routes on ${formatDateVi(addDaysIso(travelDate, 1))}`,
                )}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
        <div
          ref={carouselRef}
          className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4"
        >
          {carouselCards.map((card) => (
            <article
              key={card.key}
              className="group flex w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-stone-300 hover:shadow-xl sm:w-[330px]"
            >
              <div className="relative aspect-16/10 overflow-hidden bg-[#1c191b]">
                <img
                  src={card.image}
                  alt={`${card.origin} → ${card.destination}`}
                  loading="lazy"
                  className={`h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105 ${
                    card.image === '/images/avata8.jpg' ? 'scale-[1.12] group-hover:scale-[1.18]' : ''
                  }`}
                />
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-extrabold text-[#991b1b] shadow-xs backdrop-blur-xs">
                  Limousine 24 Cabin
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h3 className="flex items-center gap-2 text-lg font-extrabold text-[#1c1917] transition-colors group-hover:text-[#b91c1c]">
                  <span>{card.origin}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#b91c1c]" aria-hidden="true" />
                  <span>{card.destination}</span>
                </h3>

                <p className="mt-1.5 text-xs font-medium text-gray-500">{card.meta}</p>

                <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-gray-600 tabular-nums">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#b91c1c]" aria-hidden="true" />
                  <span>
                    {t('Giờ chạy:', 'Departures:')} {card.departures}
                  </span>
                </p>

                <div className="mt-5 flex items-end justify-between border-t border-gray-100 pt-4">
                  <div>
                    <span className="block text-[10px] font-extrabold tracking-wider text-gray-400 uppercase">
                      {t('Chỉ từ', 'Starting at')}
                    </span>
                    <span className="text-xl font-black text-[#d97706] tabular-nums">
                      {formatVnd(card.price)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectRoute(card)}
                    className="tl-btn-sky rounded-xl px-4 py-2 text-sm font-bold text-white"
                  >
                    {t('Đặt vé', 'Book now')}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
        )}
      </section>

      {/* 4. CHÍNH SÁCH & CAM KẾT DỊCH VỤ */}
      <section className="border-y border-gray-200/70 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-4 py-1 text-xs font-extrabold tracking-wider text-[#991b1b] uppercase">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t('AN TÂM TRÊN MỌI HÀNH TRÌNH', 'PEACE OF MIND ON EVERY TRIP')}
            </span>
            <h2 className="mt-3 text-2xl font-extrabold text-[#1c1917] sm:text-3xl">
              {t('Chính Sách & Cam Kết Dịch Vụ', 'Service Policies & Commitments')}
            </h2>
            <p className="mt-2 text-sm text-gray-500 sm:text-base">
              {t(
                'Hải Hà Limousine luôn minh bạch mọi quy định để mang lại sự an tâm tuyệt đối cho hành khách.',
                'Transparent policies designed for a safe, comfortable, and worry-free journey.',
              )}
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {policyCards.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className="flex flex-col rounded-2xl border border-gray-100 bg-[#fafaf9]/60 p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-stone-300 hover:bg-white hover:shadow-lg"
                >
                  <span
                    className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${card.tileClass}`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-extrabold text-[#1c1917]">{card.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">{card.desc}</p>
                  <Link
                    to={card.to}
                    className={`mt-4 inline-flex items-center gap-1 text-sm font-bold hover:underline ${card.linkClass}`}
                  >
                    <span>{t('Xem chi tiết', 'Learn more')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. TIN TỨC & THÔNG BÁO */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-[#991b1b]">
              <Newspaper className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-2xl font-extrabold text-[#1c1917] sm:text-3xl">
                {t('Tin Tức & Thông Báo', 'News & Announcements')}
              </h2>
              <p className="text-sm text-gray-500">
                {t(
                  'Cập nhật ưu đãi mới nhất và thông báo lịch chạy tuyến Quảng Bình – Đà Nẵng',
                  'Latest promotions and route updates for Quang Binh – Da Nang',
                )}
              </p>
            </div>
          </div>

          <Link
            to="/tintuc"
            className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-4 py-2 text-sm font-bold text-[#991b1b] transition-colors hover:bg-[#b91c1c] hover:text-white"
          >
            <span>{t('Xem tất cả', 'View all')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {articles.map((article) => (
            <article
              key={article.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-stone-300 hover:shadow-xl"
            >
              <div className="relative h-52 overflow-hidden bg-[#1c191b]">
                <img
                  src={article.image}
                  alt={article.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-extrabold text-[#991b1b] uppercase shadow-xs backdrop-blur-xs">
                  {article.category}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-[#1c1917] transition-colors group-hover:text-[#b91c1c]">
                  {article.title}
                </h3>
                <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-gray-600">
                  {article.excerpt}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-gray-500">
                    <Calendar className="h-3.5 w-3.5 text-[#b91c1c]" aria-hidden="true" />
                    {article.date}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedArticle(article)}
                    className="inline-flex items-center gap-1 font-bold text-[#b91c1c] hover:underline"
                  >
                    <span>{t('Đọc tiếp', 'Read more')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <NewsModal article={selectedArticle} onClose={() => setSelectedArticle(null)} />
    </div>
  );
}
