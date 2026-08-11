import React from 'react';
import { Article } from '../types';
import { formatPublishedDate } from '../utils/date';
import { ArticleMedia } from './ArticleMedia';

interface ArticleCardProps {
  article: Article;
  onSelectArticle: (article: Article) => void;
  layout?: 'grid' | 'horizontal';
}

export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  onSelectArticle,
  layout = 'grid',
}) => {
  if (layout === 'horizontal') {
    return (
      <div
        onClick={() => onSelectArticle(article)}
        className="group flex flex-col sm:flex-row gap-4 p-2 cursor-pointer transition-all"
      >
        <div className="sm:w-60 h-40 rounded-2xl overflow-hidden relative shrink-0 bg-neutral-100 border border-neutral-200 shadow-xs">
          <ArticleMedia
            imageUrl={article.imageUrl}
            videoUrl={article.videoUrl}
            alt={article.title}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            videoClassName="w-full h-full object-cover"
            muted
          />
          {article.isBreaking && (
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-red-600 text-white shadow-md animate-pulse whitespace-nowrap shrink-0 z-10">
              TOP NEWS
            </span>
          )}
        </div>

        <div className="flex-1 flex flex-col justify-between py-1">
          <div>
            <div className="flex items-center justify-between gap-3 mb-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-600">
                {article.category}
              </span>
              {article.readTime ? (
                <span className="text-[11px] font-semibold text-neutral-500 whitespace-nowrap shrink-0">
                  {article.readTime}
                </span>
              ) : null}
            </div>
            <h3 className="font-bold text-base sm:text-lg text-neutral-900 group-hover:text-red-600 leading-snug mb-1.5 transition-colors line-clamp-3">
              {article.title}
            </h3>
            {article.subtitle && (
              <p className="text-xs text-neutral-600 line-clamp-2 leading-relaxed">
                {article.subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold text-neutral-500 uppercase tracking-wider mt-2">
            <span>{formatPublishedDate(article.publishedAt)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onSelectArticle(article)}
      className="group flex flex-col cursor-pointer transition-all"
    >
      <div className="w-full aspect-[16/10] rounded-2xl overflow-hidden relative bg-neutral-100 border border-neutral-200 shadow-xs">
        <ArticleMedia
          imageUrl={article.imageUrl}
          videoUrl={article.videoUrl}
          alt={article.title}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          videoClassName="w-full h-full object-cover"
          muted
        />
        {article.isBreaking && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-red-600 text-white shadow-md animate-pulse whitespace-nowrap shrink-0 z-10">
            TOP NEWS
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-3 mb-1">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-600">
            {article.category}
          </span>
          {article.readTime ? (
            <span className="text-[11px] font-semibold text-neutral-500 whitespace-nowrap shrink-0">
              {article.readTime}
            </span>
          ) : null}
        </div>

        <h3 className="font-extrabold text-base sm:text-lg text-neutral-900 group-hover:text-red-600 leading-snug line-clamp-3 mb-1.5 transition-colors">
          {article.title}
        </h3>

        {article.subtitle && (
          <p className="text-xs text-neutral-600 line-clamp-2 leading-relaxed mb-3">
            {article.subtitle}
          </p>
        )}

        <div className="mt-auto flex items-center gap-2 text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
          <span>{formatPublishedDate(article.publishedAt)}</span>
        </div>
      </div>
    </div>
  );
};
