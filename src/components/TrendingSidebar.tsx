import React from 'react';
import { Article } from '../types';
import { formatPublishedDate } from '../utils/date';

interface TrendingSidebarProps {
  articles: Article[];
  onSelectArticle: (article: Article) => void;
}

export const TrendingSidebar: React.FC<TrendingSidebarProps> = ({
  articles,
  onSelectArticle,
}) => {
  const latestArticles = articles.slice(0, 5);

  return (
    <div className="h-full flex flex-col">
      <div className="mb-3 shrink-0">
        <h2 className="font-extrabold text-lg tracking-tight text-neutral-900 uppercase inline-block pb-1 border-b-2 border-red-600">
          Latest Stories
        </h2>
      </div>

      <div className="flex-1 flex flex-col justify-between min-h-0">
        {latestArticles.map((article, idx) => (
          <div
            key={article.id}
            onClick={() => onSelectArticle(article)}
            className={`group cursor-pointer py-3 ${
              idx !== latestArticles.length - 1
                ? 'border-b border-dotted border-neutral-300'
                : ''
            }`}
          >
            <h3 className="font-bold text-sm sm:text-base text-neutral-900 group-hover:text-red-600 leading-snug transition-colors line-clamp-2">
              {article.title}
            </h3>
            <p className="text-xs text-neutral-500 mt-1 font-medium">
              {formatPublishedDate(article.publishedAt)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
