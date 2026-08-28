import React from 'react';
import { Article } from '../types';
import { formatPublishedDate, formatPublishedDateTime } from '../utils/date';

interface ArticleBylineProps {
  article: Article;
  className?: string;
  showTime?: boolean;
}

/** Author name plus publication date for listings and the story page. */
export const ArticleByline: React.FC<ArticleBylineProps> = ({
  article,
  className = '',
  showTime = false,
}) => {
  const name = String(article.author?.name || '').trim() || 'GenZ TV Editorial';
  const date = showTime
    ? formatPublishedDateTime(article.publishedAt)
    : formatPublishedDate(article.publishedAt);

  return (
    <p className={className}>
      <span className="font-semibold text-neutral-700 normal-case tracking-normal">
        By {name}
      </span>
      {date ? (
        <span className="font-semibold text-neutral-500">
          {' '}
          · {date}
        </span>
      ) : null}
    </p>
  );
};
