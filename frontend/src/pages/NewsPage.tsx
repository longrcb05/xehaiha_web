import { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { NewsModal } from '../components/NewsModal';
import { NEWS_ARTICLES } from '../data/busData';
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

  return (
    <div className="bg-white py-10">
      <div className="mx-auto max-w-[1128px] px-4">
        <div className="mb-8 text-center">
          <h1 className="text-[26px] font-semibold text-[#D60B15] uppercase sm:text-[28px]">
            {t('TIN TỨC & SỰ KIỆN', 'NEWS & EVENTS')}
          </h1>
          <p className="mt-2 text-base text-[#4A4A4A]">
            {t(
              'Cập nhật thông báo lịch trình, ưu đãi vé khứ hồi và cẩm nang hành trình cùng Hải Hà Limousine',
              'Latest route schedules, promotions, and travel guides from Hai Ha Limousine',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {articles.map((article) => (
            <article
              key={article.id}
              className="tqd-card-shadow group flex flex-col overflow-hidden rounded-2xl border border-[#ECECEC] bg-white transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="relative h-52 overflow-hidden bg-neutral-900">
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

              <div className="flex flex-1 flex-col p-5">
                <div className="mb-2 flex items-center gap-1.5 text-xs text-[#637280]">
                  <Calendar className="h-3.5 w-3.5 text-[#D60B15]" aria-hidden="true" />
                  <time>{article.date}</time>
                </div>

                <h2 className="line-clamp-2 text-lg font-semibold leading-snug text-[#111111] transition-colors group-hover:text-[#D60B15]">
                  {article.title}
                </h2>

                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#637280]">
                  {article.excerpt}
                </p>

                <button
                  type="button"
                  onClick={() => setSelectedArticle(article)}
                  className="mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[#FFF1F0] px-4 py-2 text-sm font-medium text-[#D60B15] transition-colors hover:bg-[#F5232D] hover:text-white"
                >
                  {t('Đọc tiếp chi tiết', 'Read full article')}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <NewsModal article={selectedArticle} onClose={() => setSelectedArticle(null)} />
    </div>
  );
}
