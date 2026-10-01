import { Article } from '../types';

export const TOP_NEWS_LIMIT = 10;

function publishedTime(article: Article) {
  const time = new Date(article.publishedAt).getTime();
  return Number.isFinite(time) ? time : 0;
}

/** The current Top News list: the latest stories only, never older ones. */
export function selectTopNews(articles: Article[]): Article[] {
  return [...articles]
    .sort((a, b) => publishedTime(b) - publishedTime(a))
    .slice(0, TOP_NEWS_LIMIT);
}
