import React from 'react';
import { Article } from '../types';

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
        <div className="sm:w-60 h-40 rounded-2xl overflow-hidden relative shrink-0 bg-neutral-900 shadow-sm">
          <img
            src={article.imageUrl}
            alt={article.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {article.isBreaking && (
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-red-600 text-white shadow-md animate-pulse">
              BREAKING
            </span>
          )}
        </div>

        <div className="flex-1 flex flex-col justify-between py-1">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-red-600 dark:text-red-500 mb-1">
              {article.category}
            </div>
            <h3 className="font-bold text-base sm:text-lg text-neutral-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 leading-snug mb-1.5 transition-colors line-clamp-2">
              {article.title}
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
              {article.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mt-2">
            <span>By {article.author.name}</span>
            <span>•</span>
            <span>{article.publishedAt}</span>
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
      {/* Top Rounded Image Thumbnail */}
      <div className="w-full aspect-[16/10] rounded-2xl overflow-hidden relative bg-neutral-900 shadow-sm">
        <img
          src={article.imageUrl}
          alt={article.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {article.isBreaking && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-red-600 text-white shadow-md animate-pulse">
            BREAKING
          </span>
        )}
      </div>

      {/* Article Content below image */}
      <div className="mt-3 flex flex-col flex-1">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-600 dark:text-red-500 mb-1">
          {article.category}
        </span>

        <h3 className="font-extrabold text-base sm:text-lg text-neutral-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 leading-snug line-clamp-2 mb-2 transition-colors">
          {article.title}
        </h3>

        <div className="mt-auto flex items-center gap-2 text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
          <span>By {article.author.name}</span>
          <span>•</span>
          <span>{article.publishedAt}</span>
        </div>
      </div>
    </div>
  );
};
