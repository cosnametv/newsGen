import React from 'react';
import { Article } from '../types';
import { formatPublishedDate, formatPublishedDateTime } from '../utils/date';
import { authorPath } from '../utils/authorPath';

interface ArticleBylineProps {
  article: Article;
  className?: string;
  showTime?: boolean;
  onSelectAuthor?: (authorName: string) => void;
}

/** Author name (linked to dedicated archive page) plus publication date. */
export const ArticleByline: React.FC<ArticleBylineProps> = ({
  article,
  className = '',
  showTime = false,
  onSelectAuthor,
}) => {
  const name = String(article.author?.name || '').trim() || 'GenZ TV Editorial';
  const date = showTime
    ? formatPublishedDateTime(article.publishedAt)
    : formatPublishedDate(article.publishedAt);
  const href = authorPath(name);

  return (
    <p className={className}>
      <span className="font-medium text-[#5f656d] normal-case tracking-normal">
        By{' '}
        {onSelectAuthor ? (
          <a
            href={href}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSelectAuthor(name);
            }}
            className="text-[#464b52] hover:text-[#b91c1c] hover:underline underline-offset-2 transition-colors"
          >
            {name}
          </a>
        ) : (
          <a
            href={href}
            onClick={(e) => {
              e.stopPropagation();
            }}
            className="text-[#464b52] hover:text-[#b91c1c] hover:underline underline-offset-2 transition-colors"
          >
            {name}
          </a>
        )}
      </span>
      {date ? (
        <span className="font-normal text-[#787e86]">
          {' '}
          · {date}
        </span>
      ) : null}
    </p>
  );
};
