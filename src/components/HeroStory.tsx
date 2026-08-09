import React from 'react';
import { Article } from '../types';

interface HeroStoryProps {
  article: Article;
  onSelectArticle: (article: Article) => void;
}

export const HeroStory: React.FC<HeroStoryProps> = ({ article, onSelectArticle }) => {
  return (
    <div
      onClick={() => onSelectArticle(article)}
      className="group bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm hover:shadow-md transition-all p-4 sm:p-6 cursor-pointer"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Column: Image with rounded corners */}
        <div className="lg:col-span-6 relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[4/3] rounded-xl overflow-hidden bg-neutral-900">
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
            <div className="text-xs font-extrabold uppercase tracking-wider text-red-600 dark:text-red-500 mb-2">
              {article.category}
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-3 font-extrabold text-neutral-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 leading-snug tracking-tight mb-3 transition-colors">
              {article.title}
            </h1>

            <p className="text-neutral-600 dark:text-neutral-300 text-sm sm:text-base leading-relaxed line-clamp-3 mb-4">
              {article.subtitle}
            </p>
          </div>

          <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
            <span>By {article.author.name}</span>
            <span>{article.publishedAt}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
