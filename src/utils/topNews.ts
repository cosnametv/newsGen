import { Article } from '../types';

export const TOP_NEWS_LIMIT = 10;

function publishedTime(article: Article) {
  const time = new Date(article.publishedAt).getTime();
  return Number.isFinite(time) ? time : 0;
}

/** Stories an editor marked Top News in the studio, newest first. */
export function selectTopNews(articles: Article[]): Article[] {
  return articles
    .filter((article) => article.isBreaking)
    .sort((a, b) => publishedTime(b) - publishedTime(a))
    .slice(0, TOP_NEWS_LIMIT);
}
