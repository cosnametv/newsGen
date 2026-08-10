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
    .map((a) => ({ id: a.id, score: engagementScore(a) }))
    .filter((a) => a.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return new Set(ranked.map((a) => a.id));
}
