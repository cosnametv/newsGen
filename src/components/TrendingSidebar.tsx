import React from 'react';
import { Article } from '../types';

interface TrendingSidebarProps {
  articles: Article[];
  onSelectArticle: (article: Article) => void;
}

export const TrendingSidebar: React.FC<TrendingSidebarProps> = ({
  articles,
  onSelectArticle,
}) => {
  const topArticles = [...articles]
    .sort((a, b) => b.views - a.views)
    .slice(0, 6);

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 shadow-sm">
      {/* Header with solid orange underline */}
      <div className="mb-4">
        <h2 className="font-extrabold text-lg tracking-tight text-neutral-900 dark:text-white uppercase inline-block pb-1 border-b-2 border-amber-500">
          LATEST STORIES
        </h2>
      </div>

      {/* Dotted list of articles */}
      <div className="space-y-3">
        {topArticles.map((article, idx) => (
          <div
            key={article.id}
            onClick={() => onSelectArticle(article)}
            className={`group cursor-pointer pb-3 ${
              idx !== topArticles.length - 1
                ? 'border-b border-dotted border-neutral-300 dark:border-neutral-700'
                : ''
            }`}
          >
            <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-neutral-100 group-hover:text-red-600 dark:group-hover:text-red-400 leading-snug transition-colors">
              {article.title}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 font-medium">
              {article.publishedAt}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
