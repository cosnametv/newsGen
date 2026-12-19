import React, { useMemo } from 'react';
import { Article } from '../types';
import { formatPublishedDate } from '../utils/date';
import { formatCompactViews, selectTrendingNow } from '../utils/trending';
import { ArticleMedia } from './ArticleMedia';
import { mediaAltText } from '../utils/mediaTitle';

interface TrendingSidebarProps {
  articles: Article[];
  onSelectArticle: (article: Article) => void;
  excludeIds?: Set<string>;
}

export const TrendingSidebar: React.FC<TrendingSidebarProps> = ({
  articles,
  onSelectArticle,
  excludeIds,
}) => {
  const latestArticles = useMemo(() => articles.slice(0, 5), [articles]);
  const trendingNow = useMemo(
    () => selectTrendingNow(articles, 5),
    [articles]
  );

  // Fill remaining sidebar height below Trending Now with fresh stories
  const quickReads = useMemo(() => {
    const used = new Set<string>([
      ...latestArticles.map((a) => a.id),
      ...trendingNow.map((a) => a.id),
    ]);
    const preferred = articles.filter(
      (a) => !used.has(a.id) && !(excludeIds && excludeIds.has(a.id))
    );
    if (preferred.length >= 6) return preferred.slice(0, 8);
    const fallback = articles.filter((a) => !used.has(a.id));
    return fallback.slice(0, 8);
  }, [articles, latestArticles, trendingNow, excludeIds]);

  return (
    <div className="h-full flex flex-col gap-7">
      {/* Latest Stories */}
      <section aria-labelledby="latest-stories-heading">
        <div className="mb-2.5 pb-2 border-b border-[#e3dfd6]">
          <h2
            id="latest-stories-heading"
            className="font-news font-semibold text-xl tracking-tight text-[#2f3338] inline-block border-b-2 border-[#b91c1c] pb-1 -mb-[9px]"
          >
            Latest Stories
          </h2>
        </div>

        <div className="flex flex-col">
          {latestArticles.map((article, idx) => (
            <div
              key={article.id}
              onClick={() => onSelectArticle(article)}
              className={`group cursor-pointer py-3 ${
                idx !== latestArticles.length - 1
                  ? 'border-b border-dotted border-[#d6d1c6]'
                  : ''
              }`}
            >
              <h3 className="font-news font-semibold text-[15px] sm:text-base text-[#2f3338] group-hover:text-[#b91c1c] leading-snug transition-colors line-clamp-2">
                {article.title}
              </h3>
              <p className="text-xs text-[#787e86] mt-1 font-normal">
                {formatPublishedDate(article.publishedAt)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Trending Now — calculated on weekly views */}
      {trendingNow.length > 0 && (
        <section aria-labelledby="trending-now-heading">
          <div className="mb-2.5 pb-2 border-b border-[#e3dfd6] flex items-baseline justify-between gap-2">
            <h2
              id="trending-now-heading"
              className="font-news font-semibold text-xl tracking-tight text-[#2f3338] inline-block border-b-2 border-[#b91c1c] pb-1 -mb-[9px]"
            >
              Trending Now
            </h2>
            <span className="text-[11px] text-[#787e86]">This week</span>
          </div>

          <ol className="flex flex-col">
            {trendingNow.map((article, idx) => {
              const weeklyCount =
                typeof article.weeklyViews === 'number' && article.weeklyViews > 0
                  ? article.weeklyViews
                  : 0;
              return (
                <li
                  key={article.id}
                  onClick={() => onSelectArticle(article)}
                  className={`group cursor-pointer py-3 flex items-start gap-3 ${
                    idx !== trendingNow.length - 1
                      ? 'border-b border-dotted border-[#d6d1c6]'
                      : ''
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="font-news text-xl font-semibold text-[#c5bfb2] group-hover:text-[#b91c1c] tabular-nums leading-none pt-0.5 w-5 shrink-0 transition-colors"
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-news font-semibold text-[15px] text-[#2f3338] group-hover:text-[#b91c1c] leading-snug transition-colors line-clamp-2">
                      {article.title}
                    </h3>
                    <p className="text-xs text-[#787e86] mt-1 font-normal tabular-nums">
                      {article.category}
                      {weeklyCount > 0 ? (
                        <>
                          {' '}
                          · {formatCompactViews(weeklyCount)}{' '}
                          {weeklyCount === 1 ? 'view' : 'views'} this week
                        </>
                      ) : (
                        <> · {formatPublishedDate(article.publishedAt)}</>
                      )}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* More to Read — balances sidebar height beside the hero + 2-column left feed */}
      {quickReads.length > 0 && (
        <section aria-labelledby="sidebar-more-heading">
          <div className="mb-2.5 pb-2 border-b border-[#e3dfd6]">
            <h2
              id="sidebar-more-heading"
              className="font-news font-semibold text-xl tracking-tight text-[#2f3338] inline-block border-b-2 border-[#b91c1c] pb-1 -mb-[9px]"
            >
              More to Read
            </h2>
          </div>

          <div className="flex flex-col">
            {quickReads.map((article, idx) => (
              <div
                key={article.id}
                onClick={() => onSelectArticle(article)}
                className={`group cursor-pointer py-3 flex items-start gap-3 ${
                  idx !== quickReads.length - 1
                    ? 'border-b border-dotted border-[#d6d1c6]'
                    : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#b91c1c] block mb-0.5">
                    {article.category}
                  </span>
                  <h3 className="font-news font-semibold text-[14px] text-[#2f3338] group-hover:text-[#b91c1c] leading-snug transition-colors line-clamp-2">
                    {article.title}
                  </h3>
                  <p className="text-[11px] text-[#787e86] mt-1 font-normal">
                    {formatPublishedDate(article.publishedAt)}
                  </p>
                </div>
                {(article.imageUrl || article.videoUrl) && (
                  <div className="w-20 aspect-[4/3] rounded-lg overflow-hidden shrink-0 bg-[#edeae2] border border-[#e3dfd6]">
                    <ArticleMedia
                      imageUrl={article.imageUrl}
                      videoUrl={article.videoUrl}
                      alt={mediaAltText(article.imageCaption, article.title)}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
