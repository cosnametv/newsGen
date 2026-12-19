import type { Article } from '../types';

export function isHomePath(pathname: string): boolean {
  const path = (pathname || '').replace(/\/+$/, '') || '/';
  return path === '/' || path === '/index.html';
}

/** Slug strings to try against the database for a browser pathname. */
export function slugLookupCandidates(
  pathname: string,
  maxLen = 200
): string[] {
  const raw = String(pathname || '').trim().slice(0, maxLen);
  if (!raw) return [];
  const withSlash = (raw.startsWith('/') ? raw : `/${raw}`).replace(
    /\/+$/,
    ''
  );
  if (!withSlash || isHomePath(withSlash)) return [];
  const tail = withSlash.replace(/^\/article\/*/i, '').replace(/^\/+/, '');
  const candidates = [
    raw.replace(/\/+$/, ''),
    withSlash,
    tail ? `/article/${tail}` : '',
    tail ? `/${tail}` : '',
  ].filter((s) => s && s !== '/');
  return [...new Set(candidates)];
}

/** Match an article by full slug or by the segment after /article/. */
export function findArticleByPath(
  pathname: string,
  articles: Article[]
): Article | undefined {
  const path = (pathname || '').replace(/\/+$/, '') || '/';
  if (isHomePath(path)) return undefined;

  return articles.find((a) => {
    if (a.slug.toLowerCase() === path.toLowerCase()) return true;
    const cleanArticleSlug = a.slug.replace(/^\/article\/*/, '').toLowerCase();
    const cleanPath = path.replace(/^\/article\/*/, '').toLowerCase();
    return Boolean(cleanArticleSlug) && cleanArticleSlug === cleanPath;
  });
}

/** Path that should resolve to an article, category, author, admin, or legal — not the home feed yet. */
export function isUnresolvedDeepPath(
  pathname: string,
  opts: {
    articles: Article[];
    categories: string[];
    isAdmin: (path: string) => boolean;
    parseLegal: (path: string) => string | null;
    findCategory: (path: string, categories: string[]) => string | null;
    isAuthor?: (path: string) => boolean;
  }
): boolean {
  const path = (pathname || '').replace(/\/+$/, '') || '/';
  if (isHomePath(path)) return false;
  if (opts.isAdmin(path)) return false;
  if (opts.parseLegal(path)) return false;
  if (opts.isAuthor?.(path)) return false;
  if (findArticleByPath(path, opts.articles)) return false;
  if (opts.findCategory(path, opts.categories)) return false;
  return true;
}
