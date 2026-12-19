import type { Article } from '../types';

const CACHE_KEY = 'genztv_articles_cache_v2';
const LEGACY_CACHE_KEY = 'genztv_articles_cache_v1';
const MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24h max retention before dropping
const FRESH_MS = 1000 * 60; // 60s stale-while-revalidate window
const FALLBACK_TRIM_COUNT = 60;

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

/**
 * Strip heavy article body text and comments before writing to localStorage so
 * large newsrooms never hit the 5MB quota and homepage paints stay instant.
 */
function toSlimCacheArticle(article: Article): Article {
  return {
    ...article,
    content: '',
    comments: [],
  };
}

function readCachePayload(): ArticlesCachePayload | null {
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
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Load previously fetched live articles (never seed/demo data). */
export function loadArticlesCache(): Article[] | null {
  return readCachePayload()?.articles ?? null;
}

/** True when cached articles were saved recently enough to skip blocking refetches. */
export function isArticlesCacheFresh(maxAgeMs = FRESH_MS): boolean {
  const payload = readCachePayload();
  if (!payload) return false;
  return Date.now() - payload.savedAt < maxAgeMs;
}

export function saveArticlesCache(articles: Article[]): void {
  if (!Array.isArray(articles)) return;
  try {
    localStorage.removeItem(LEGACY_CACHE_KEY);
  } catch {
    // ignore
  }
  const slim = articles.map(toSlimCacheArticle);
  const write = (items: Article[]) => {
    const payload: ArticlesCachePayload = {
      savedAt: Date.now(),
      articles: items,
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  };
  try {
    write(slim);
  } catch {
    // Quota tight — keep the most recent articles only
    try {
      write(slim.slice(0, FALLBACK_TRIM_COUNT));
    } catch {
      // Private mode or storage disabled — ignore
    }
  }
}

export function clearArticlesCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(LEGACY_CACHE_KEY);
  } catch {
    // ignore
  }
}
