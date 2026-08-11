import React, { useEffect, useMemo, useState } from 'react';
import { Article } from '../types';
import { formatPublishedDate } from '../utils/date';
import { ArticleMedia } from './ArticleMedia';

const MAX_TOP_NEWS = 10;
const AUTO_ADVANCE_MS = 6500;

interface HeroStoryProps {
  articles: Article[];
  onSelectArticle: (article: Article) => void;
}

export const HeroStory: React.FC<HeroStoryProps> = ({
  articles,
  onSelectArticle,
}) => {
  const slides = useMemo(
    () => articles.slice(0, MAX_TOP_NEWS),
    [articles]
  );
  const slideKey = useMemo(() => slides.map((a) => a.id).join('|'), [slides]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = slides.length;
  const article = slides[Math.min(index, Math.max(count - 1, 0))];

  useEffect(() => {
    setIndex(0);
  }, [slideKey]);

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, index]);

  if (!article) return null;

  return (
    <div
      className="relative flex flex-col min-w-0"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        onClick={() => onSelectArticle(article)}
        className="group cursor-pointer min-w-0"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start min-w-0">
          <div className="lg:col-span-7 min-w-0 w-full">
            <div className="relative w-full aspect-[16/10] sm:aspect-[5/4] overflow-hidden rounded-xl bg-neutral-100">
              <ArticleMedia
                key={article.id}
                imageUrl={article.imageUrl}
                videoUrl={article.videoUrl}
                alt={article.title}
                className="absolute inset-0 h-full w-full"
                imgClassName="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                videoClassName="absolute inset-0 h-full w-full object-cover"
                muted
                autoPlay={Boolean(article.videoUrl)}
              />
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-red-600 text-white shadow-md z-10">
                TOP NEWS
              </span>
              {article.videoUrl && (
                <span className="absolute bottom-3 left-3 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-black/70 text-white z-10">
                  Video
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 flex flex-col justify-between gap-4 py-0.5 self-stretch">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-red-600">
                  {article.category}
                </span>
                {article.readTime ? (
                  <span className="text-xs font-semibold text-neutral-500 whitespace-nowrap shrink-0">
                    {article.readTime}
                  </span>
                ) : null}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 group-hover:text-red-600 leading-snug tracking-tight mb-3 transition-colors break-words line-clamp-5">
                {article.title}
              </h1>

              <p className="text-neutral-600 text-sm sm:text-base leading-relaxed line-clamp-4 mb-4 break-words">
                {article.subtitle}
              </p>
            </div>

            <div className="pt-3 border-t border-neutral-200 flex items-center justify-end text-xs font-bold text-neutral-600 uppercase tracking-wider">
              <span>{formatPublishedDate(article.publishedAt)}</span>
            </div>
          </div>
        </div>
      </div>

      {count > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-3 shrink-0">
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Show top news ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === index
                  ? 'w-5 bg-red-600'
                  : 'w-1.5 bg-neutral-300 hover:bg-neutral-400'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
