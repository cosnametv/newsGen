import React, { useEffect, useMemo, useState } from 'react';
import { Article } from '../types';
import { ArticleMedia } from './ArticleMedia';
import { ArticleByline } from './ArticleByline';
import { mediaAltText } from '../utils/mediaTitle';

const MAX_TOP_NEWS = 10;
const AUTO_ADVANCE_MS = 6500;

interface HeroStoryProps {
  articles: Article[];
  onSelectArticle: (article: Article) => void;
  onSelectAuthor?: (authorName: string) => void;
}

export const HeroStory: React.FC<HeroStoryProps> = ({
  articles,
  onSelectArticle,
  onSelectAuthor,
}) => {
  const slides = useMemo(
    () => articles.slice(0, MAX_TOP_NEWS),
    [articles]
  );
  const slideKey = useMemo(() => slides.map((a) => a.id).join('|'), [slides]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  const count = slides.length;
  const article = slides[Math.min(index, Math.max(count - 1, 0))];

  useEffect(() => {
    setIndex(0);
  }, [slideKey]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (count <= 1 || paused || !tabVisible) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, tabVisible, index]);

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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start min-w-0">
          <div className="lg:col-span-7 min-w-0 w-full">
            <div className="relative w-full aspect-[16/10] sm:aspect-[5/4] overflow-hidden rounded-xl bg-[#edeae2] border border-[#e3dfd6]">
              <ArticleMedia
                key={article.id}
                imageUrl={article.imageUrl}
                videoUrl={article.videoUrl}
                alt={mediaAltText(article.imageCaption, article.title)}
                className="absolute inset-0 h-full w-full"
                imgClassName="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                loading={index === 0 ? 'eager' : 'lazy'}
                fetchPriority={index === 0 ? 'high' : 'auto'}
              />
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded text-[10px] font-semibold uppercase tracking-wider bg-[#b91c1c] text-white shadow-sm z-10">
                Top News
              </span>
              {article.videoUrl && (
                <span className="absolute bottom-3 left-3 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-[#2f3338]/80 text-white z-10">
                  Video
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 flex flex-col justify-between gap-4 py-0.5 self-stretch">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#b91c1c]">
                  {article.category}
                </span>
                {article.readTime ? (
                  <span className="text-xs font-normal text-[#787e86] whitespace-nowrap shrink-0">
                    {article.readTime}
                  </span>
                ) : null}
              </div>

              <h1 className="font-news text-2xl sm:text-[32px] font-semibold text-[#2f3338] group-hover:text-[#b91c1c] leading-[1.2] tracking-[-0.01em] mb-3 transition-colors break-words line-clamp-5">
                {article.title}
              </h1>

              <p className="text-[#5f656d] text-sm sm:text-[15px] leading-relaxed line-clamp-4 mb-4 break-words">
                {article.subtitle}
              </p>
            </div>

            <div className="pt-3 border-t border-[#e3dfd6]">
              <ArticleByline
                article={article}
                onSelectAuthor={onSelectAuthor}
                className="text-xs leading-snug"
              />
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
                  ? 'w-5 bg-[#b91c1c]'
                  : 'w-1.5 bg-[#cbc5b8] hover:bg-[#a9a294]'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
