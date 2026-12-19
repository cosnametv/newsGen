import React from 'react';
import { Article } from '../types';
import { ArticleMedia } from './ArticleMedia';
import { ArticleByline } from './ArticleByline';
import { mediaAltText } from '../utils/mediaTitle';

interface ArticleCardProps {
  article: Article;
  onSelectArticle: (article: Article) => void;
  onSelectAuthor?: (authorName: string) => void;
  layout?: 'grid' | 'horizontal';
  showTopNews?: boolean;
}

export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  onSelectArticle,
  onSelectAuthor,
  layout = 'grid',
  showTopNews = false,
}) => {
  if (layout === 'horizontal') {
    return (
      <div
        onClick={() => onSelectArticle(article)}
        className="group flex flex-col sm:flex-row gap-4 p-2 cursor-pointer transition-all"
      >
        <div className="sm:w-60 h-40 rounded-xl overflow-hidden relative shrink-0 bg-[#edeae2] border border-[#e3dfd6]">
          <ArticleMedia
            imageUrl={article.imageUrl}
            videoUrl={article.videoUrl}
            alt={mediaAltText(article.imageCaption, article.title)}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
          {showTopNews && (
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-[#b91c1c] text-white shadow-sm whitespace-nowrap shrink-0 z-10">
              Top News
            </span>
          )}
        </div>

        <div className="flex-1 flex flex-col justify-between py-1">
          <div>
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#b91c1c]">
                {article.category}
              </span>
              {article.readTime ? (
                <span className="text-[11px] font-normal text-[#787e86] whitespace-nowrap shrink-0">
                  {article.readTime}
                </span>
              ) : null}
            </div>
            <h3 className="font-news font-semibold text-lg sm:text-[19px] text-[#2f3338] group-hover:text-[#b91c1c] leading-[1.3] mb-1.5 transition-colors line-clamp-3">
              {article.title}
            </h3>
            {article.subtitle && (
              <p className="text-[13px] text-[#5f656d] line-clamp-2 leading-relaxed">
                {article.subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs mt-2.5">
            <ArticleByline
              article={article}
              onSelectAuthor={onSelectAuthor}
              className="text-xs leading-snug"
            />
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
      <div className="w-full aspect-[16/10] rounded-xl overflow-hidden relative bg-[#edeae2] border border-[#e3dfd6]">
        <ArticleMedia
          imageUrl={article.imageUrl}
          videoUrl={article.videoUrl}
          alt={mediaAltText(article.imageCaption, article.title)}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        {showTopNews && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded text-[10px] font-semibold uppercase tracking-wider bg-[#b91c1c] text-white shadow-sm whitespace-nowrap shrink-0 z-10">
            Top News
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-3 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#b91c1c]">
            {article.category}
          </span>
          {article.readTime ? (
            <span className="text-[11px] font-normal text-[#787e86] whitespace-nowrap shrink-0">
              {article.readTime}
            </span>
          ) : null}
        </div>

        <h3 className="font-news font-semibold text-lg sm:text-[19px] text-[#2f3338] group-hover:text-[#b91c1c] leading-[1.3] line-clamp-3 mb-2 transition-colors">
          {article.title}
        </h3>

        {article.subtitle && (
          <p className="text-[13px] text-[#5f656d] line-clamp-2 leading-relaxed mb-3">
            {article.subtitle}
          </p>
        )}

        <div className="mt-auto flex items-center gap-2 text-xs pt-1">
          <ArticleByline
            article={article}
            onSelectAuthor={onSelectAuthor}
            className="text-xs leading-snug"
          />
        </div>
      </div>
    </div>
  );
};
