import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Newspaper, PhoneCall, Ticket } from 'lucide-react';
import { NewsModal } from '../components/NewsModal';
import { COMPANY_INFO, NEWS_ARTICLES } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../services/api';
import type { NewsArticle } from '../types';

export function NewsPage() {
  const { t } = useLanguage();
  const [articles, setArticles] = useState<NewsArticle[]>(NEWS_ARTICLES);
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getNews()
      .then((data) => {
        if (active && data.length > 0) setArticles(data);
      })
      .catch(() => {
        // Keep local fallback when backend is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const [featured, ...restArticles] = articles;

  return (
    <div className="bg-[#fafaf9] py-12 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-10 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-4 py-1.5 text-xs font-extrabold tracking-wider text-[#991b1b] uppercase">
            <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
            {t('TIN TỨC & THÔNG BÁO', 'NEWS & ANNOUNCEMENTS')}
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1c1917] sm:text-4xl">
            {t('Tin Tức & Thông Báo Mới Nhất', 'Latest News & Announcements')}
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-gray-500 sm:text-base">
            {t(
              'Cập nhật thông báo lịch trình, điểm đón trả và cẩm nang hành trình cùng Hải Hà Limousine',
              'Latest route schedules, pickup announcements, and travel guides from Hai Ha Limousine',
            )}
          </p>
        </div>

        {/* 2-Column Layout matching thanhlien.vn/nhaxe/tintuc.php (8 cols + 4 cols sidebar) */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Main News Column (8 cols) */}
          <div className="space-y-6 lg:col-span-8">
            {/* Featured Lead Article */}
            {featured && (
              <article className="group overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-md transition-all hover:border-stone-300 hover:shadow-xl">
                <div className="relative h-64 overflow-hidden bg-[#1c191b] sm:h-80">
                  <img
                    src={featured.image}
                    alt={featured.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1c191b]/80 via-[#1c191b]/20 to-transparent" />
                  <span className="absolute top-4 left-4 rounded-full bg-[#b91c1c] px-3.5 py-1 text-xs font-extrabold text-white uppercase">
                    {featured.category}
                  </span>
                </div>

                <div className="p-6 sm:p-8">
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                    <Calendar className="h-3.5 w-3.5 text-[#b91c1c]" aria-hidden="true" />
                    <time>{featured.date}</time>
                  </div>
                  <h2 className="text-xl font-extrabold leading-snug text-[#1c1917] transition-colors group-hover:text-[#b91c1c] sm:text-2xl">
                    {featured.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-gray-600 sm:text-base">
                    {featured.excerpt}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedArticle(featured)}
                    className="tl-btn-sky mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
                  >
                    <span>{t('Đọc chi tiết bài viết', 'Read full article')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            )}

            {/* Remaining Articles Grid */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {restArticles.map((article) => (
                <article
                  key={article.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-stone-300 hover:shadow-xl"
                >
                  <div className="relative h-48 overflow-hidden bg-[#1c191b]">
                    <img
                      src={article.image}
                      alt={article.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-extrabold text-[#991b1b] uppercase shadow-xs">
                      {article.category}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-gray-500">
                      <Calendar className="h-3.5 w-3.5 text-[#b91c1c]" aria-hidden="true" />
                      <time>{article.date}</time>
                    </div>

                    <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-[#1c1917] transition-colors group-hover:text-[#b91c1c]">
                      {article.title}
                    </h3>

                    <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">
                      {article.excerpt}
                    </p>

                    <button
                      type="button"
                      onClick={() => setSelectedArticle(article)}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#b91c1c] hover:underline"
                    >
                      <span>{t('Đọc tiếp', 'Read more')}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Right Sticky Sidebar matching thanhlien.vn/nhaxe/tintuc.php (4 cols) */}
          <aside className="space-y-6 lg:sticky lg:top-24 lg:col-span-4">
            {/* Sky-Blue Quick Booking Widget */}
            <div className="tl-sky-gradient rounded-3xl p-6 text-white shadow-xl">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 text-[#fbbf24]">
                <Ticket className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-xl font-extrabold">
                {t('Đặt Vé Xe Nhanh', 'Quick Ticket Booking')}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-red-100/90">
                {t(
                  'Chọn ngay cabin phòng nằm VIP tuyến Quảng Bình – Quảng Trị – Huế – Đà Nẵng với giá vé niêm yết.',
                  'Reserve your VIP sleeper cabin on the Quang Binh – Da Nang route at listed fares.',
                )}
              </p>
              <Link
                to="/lichtrinh"
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#fbbf24] px-5 text-sm font-black text-[#1c1917] shadow-md transition-transform hover:-translate-y-0.5 hover:bg-amber-300"
              >
                <span>{t('Tìm chuyến & Chọn ghế', 'Search & Select Seats')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {/* Warm Amber Direct Hotline Box */}
            <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-6 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#1c1917]">
                {t('Cần Hỗ Trợ Trực Tiếp?', 'Need Direct Support?')}
              </h2>
              <p className="mt-1.5 text-sm text-gray-600">
                {t(
                  'Tổng đài đặt vé & CSKH Hải Hà Limousine luôn sẵn sàng hỗ trợ quý khách 24/7.',
                  'Our customer care desk is ready to assist you 24/7.',
                )}
              </p>

              <div className="mt-4 space-y-2.5">
                <a
                  href={`tel:${COMPANY_INFO.hotlineRaw}`}
                  className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-xs ring-1 ring-amber-200/80 transition-colors hover:bg-amber-100/50"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-[#d97706]">
                    <PhoneCall className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <span className="block text-[11px] font-bold text-gray-500 uppercase">
                      {t('Tổng đài đặt vé (24/7)', 'Booking Hotline (24/7)')}
                    </span>
                    <span className="text-lg font-black text-[#1c1917] tabular-nums">
                      {COMPANY_INFO.hotline}
                    </span>
                  </div>
                </a>

                <a
                  href={`tel:${COMPANY_INFO.hotlineSecondaryRaw}`}
                  className="flex items-center justify-between rounded-xl border border-amber-200 bg-white/80 px-4 py-2.5 text-sm font-bold text-[#1c1917] hover:bg-white"
                >
                  <span className="text-gray-500">{t('Hotline CSKH:', 'Support:')}</span>
                  <span className="text-[#d97706] tabular-nums">
                    {COMPANY_INFO.hotlineSecondary}
                  </span>
                </a>

                <a
                  href={COMPANY_INFO.zaloUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0068FF] px-3 text-center text-xs font-bold text-white transition-opacity hover:opacity-90 sm:text-sm"
                >
                  {t('Zalo CSKH & Phản ánh', 'Zalo Feedback & Care')}
                </a>
                <p className="text-center text-[11px] text-gray-500">
                  {t(
                    '* Đặt vé vui lòng gọi 0905.619.619 (Zalo không nhận đặt vé).',
                    '* For bookings please call 0905.619.619 (Zalo is for support & feedback only).',
                  )}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <NewsModal article={selectedArticle} onClose={() => setSelectedArticle(null)} />
    </div>
  );
}
