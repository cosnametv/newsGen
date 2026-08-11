import type { Article } from '../types';

const CACHE_KEY = 'genztv_articles_cache_v1';
const MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24h — still revalidated on every load

type ArticlesCachePayload = {
  savedAt: number;
  articles: Article[];
};

function isArticleArray(value: unknown): value is Article[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as Article).id === 'string' &&
        typeof (item as Article).title === 'string' &&
        typeof (item as Article).slug === 'string'
    )
  );
}

/** Load previously fetched live articles (never seed/demo data). */
export function loadArticlesCache(): Article[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ArticlesCachePayload;
    if (!parsed || !isArticleArray(parsed.articles)) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    if (
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > MAX_AGE_MS
    ) {
      // Expired — drop so we don't flash very stale content; fetch will refill
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return parsed.articles;
  } catch {
    return null;
  }
}

export function saveArticlesCache(articles: Article[]): void {
  if (!Array.isArray(articles)) return;
  try {
    const payload: ArticlesCachePayload = {
      savedAt: Date.now(),
      articles,
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Quota / private mode — ignore
  }
}

export function clearArticlesCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}
