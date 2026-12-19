/** Absolute max articles that may show Trending at once. */
export const TRENDING_HARD_CAP = 10;

/** When the catalog is small, Trending is at most this share of all articles. */
export const TRENDING_MAX_SHARE = 0.3;

export type EngagementInput = {
  id: string;
  views: number;
  readSeconds: number;
  publishedAt: string;
  readTime?: string;
};

/**
 * Engagement score from views + time spent reading.
 * - Each view counts as 1
 * - Every ~15s of reading counts as 1
 * - Completing more of the estimated read time earns a small depth bonus
 * - Mild recency so fresh stories can climb
 */
export function engagementScore(input: EngagementInput): number {
  const views = Math.max(0, Number(input.views) || 0);
  const readSeconds = Math.max(0, Number(input.readSeconds) || 0);
  const expectedSeconds = estimatedReadSeconds(input.readTime);

  const viewScore = views;
  const timeScore = readSeconds / 15;
  const depth =
    expectedSeconds > 0
      ? Math.min(2, readSeconds / expectedSeconds) * Math.log10(views + 10)
      : 0;

  const ageHours = Math.max(
    1,
    (Date.now() - new Date(input.publishedAt).getTime()) / 3_600_000
  );
  const recency = 1 / Math.pow(ageHours + 6, 0.25);

  return (viewScore + timeScore + depth) * (0.75 + 0.25 * recency);
}

export function estimatedReadSeconds(readTime?: string): number {
  const match = String(readTime || '').match(/(\d+)/);
  const minutes = match ? Math.max(1, Number(match[1])) : 3;
  return minutes * 60;
}

/**
 * How many Trending badges to award for a catalog of `total` articles.
 * - Never more than 10
 * - Never more than 30% of the catalog
 * - Never every article (always leave at least one non-trending when total > 0)
 */
export function trendingLimitForCount(total: number): number {
  const n = Math.max(0, Math.floor(total));
  if (n <= 0) return 0;

  const byShare = Math.floor(n * TRENDING_MAX_SHARE);
  const capped = Math.min(TRENDING_HARD_CAP, byShare);
  // Never mark the entire catalog as Trending
  return Math.min(capped, n - 1);
}

/**
 * Pick article ids that should show the Trending badge (best by engagement).
 */
export function pickTrendingIds(articles: EngagementInput[]): Set<string> {
  const limit = trendingLimitForCount(articles.length);
  if (limit <= 0) return new Set();

  const ranked = [...articles]
    .filter((a) => (Number(a.views) || 0) > 0)
    .map((a) => ({ id: a.id, score: engagementScore(a) }))
    .filter((a) => a.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return new Set(ranked.map((a) => a.id));
}

export type WeeklyArticleLike = {
  id: string;
  views?: number;
  weeklyViews?: number;
  publishedAt: string;
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function isWithinLast7Days(publishedAt: string, nowMs = Date.now()): boolean {
  const ts = new Date(publishedAt).getTime();
  return Number.isFinite(ts) && ts >= nowMs - WEEK_MS;
}

/**
 * Rank stories for the "Trending Now" section strictly by rolling last-7-days views.
 * Lifetime overall views on older articles are never used to rank Trending.
 */
export function selectTrendingNow<T extends WeeklyArticleLike>(
  articles: T[],
  limit = 5,
  excludeIds?: Set<string>
): T[] {
  const pool = excludeIds
    ? articles.filter((a) => !excludeIds.has(a.id))
    : [...articles];
  if (pool.length === 0) return [];

  const withRolling = pool
    .filter((a) => (Number(a.weeklyViews) || 0) > 0)
    .sort((a, b) => {
      const byWeekly = (Number(b.weeklyViews) || 0) - (Number(a.weeklyViews) || 0);
      if (byWeekly !== 0) return byWeekly;
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

  if (withRolling.length > 0) {
    if (withRolling.length >= limit) return withRolling.slice(0, limit);
    const chosenIds = new Set(withRolling.map((a) => a.id));
    const filler = pool
      .filter((a) => !chosenIds.has(a.id) && isWithinLast7Days(a.publishedAt))
      .sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    return [...withRolling, ...filler].slice(0, limit);
  }

  // Fallback when daily view buckets aren't populated yet: only articles published
  // within the rolling last 7 days (never lifetime views of older stories).
  const recent = pool.filter((a) => isWithinLast7Days(a.publishedAt));
  if (recent.length > 0) {
    return recent
      .sort((a, b) => {
        const byViews = (Number(b.views) || 0) - (Number(a.views) || 0);
        if (byViews !== 0) return byViews;
        return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
      })
      .slice(0, limit);
  }

  return pool
    .sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    )
    .slice(0, limit);
}

export function formatCompactViews(count: number): string {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}
