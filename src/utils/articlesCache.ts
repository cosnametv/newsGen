import type { Article } from '../types';

const CACHE_KEY = 'genztv_articles_cache_v2';
const LEGACY_CACHE_KEY = 'genztv_articles_cache_v1';
const MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24h max retention before dropping
const FRESH_MS = 1000 * 60; // 60s stale-while-revalidate window
const FULL_BODY_CACHE_COUNT = 30;
const FALLBACK_TRIM_COUNT = 60;
const MAX_SERIALIZED_BYTES = 1_800_000;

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
 * Strip heavy article body text and comments for older stories before writing
 * to localStorage so large newsrooms stay well below the 5MB quota while
 * recent stories still open instantaneously with their full body text.
 */
function toSlimCacheArticle(article: Article): Article {
  return {
    ...article,
    content: '',
    comments: [],
  };
}

function toHybridCacheArticle(article: Article, index: number): Article {
  if (index < FULL_BODY_CACHE_COUNT && article.content) {
    return {
      ...article,
      comments: [],
    };
  }
  return toSlimCacheArticle(article);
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
  const write = (items: Article[]) => {
    const payload: ArticlesCachePayload = {
      savedAt: Date.now(),
      articles: items,
    };
    const serialized = JSON.stringify(payload);
    if (serialized.length > MAX_SERIALIZED_BYTES) {
      throw new Error('cache_too_large');
    }
    localStorage.setItem(CACHE_KEY, serialized);
  };

  try {
    write(articles.map(toHybridCacheArticle));
    return;
  } catch {
    // Fall back to slim list (no bodies)
  }

  const slim = articles.map(toSlimCacheArticle);
  try {
    write(slim);
  } catch {
    try {
      const payload: ArticlesCachePayload = {
        savedAt: Date.now(),
        articles: slim.slice(0, FALLBACK_TRIM_COUNT),
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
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
