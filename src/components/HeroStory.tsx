import React from 'react';
import { Article } from '../types';
import { formatPublishedDate } from '../utils/date';

interface HeroStoryProps {
  article: Article;
  onSelectArticle: (article: Article) => void;
}

export const HeroStory: React.FC<HeroStoryProps> = ({ article, onSelectArticle }) => {
  return (
    <div
      onClick={() => onSelectArticle(article)}
      className="group bg-white border border-neutral-200 rounded-2xl shadow-xs hover:shadow-md transition-all p-4 sm:p-6 cursor-pointer"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Column: Image with rounded corners */}
        <div className="lg:col-span-6 relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100">
          <img
            src={article.imageUrl}
            alt={article.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          {article.isBreaking && (
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-red-600 text-white shadow-md animate-pulse">
              TOP NEWS
            </span>
          )}
        </div>

        {/* Right Column: Category, Title, Subtitle, Author */}
        <div className="lg:col-span-6 flex flex-col justify-between h-full py-1">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-red-600 mb-2">
              {article.category}
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-3 font-extrabold text-neutral-900 group-hover:text-red-600 leading-snug tracking-tight mb-3 transition-colors">
              {article.title}
            </h1>

            <p className="text-neutral-600 text-sm sm:text-base leading-relaxed line-clamp-3 mb-4">
              {article.subtitle}
            </p>
          </div>

          <div className="pt-4 border-t border-neutral-100 flex items-center justify-end text-xs font-bold text-neutral-600 uppercase tracking-wider">
            <span>{formatPublishedDate(article.publishedAt)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
