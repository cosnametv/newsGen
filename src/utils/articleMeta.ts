const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'that', 'this',
  'these', 'those', 'it', 'its', 'into', 'over', 'under', 'after', 'before', 'about',
  'across', 'via', 'will', 'can', 'has', 'have', 'had', 'their', 'our', 'your', 'new',
  'more', 'than', 'how', 'what', 'when', 'where', 'who', 'why', 'amid', 'amidst',
]);

/** Derive tags from subtitle/summary text. */
export function generateTagsFromSubtitle(subtitle: string, category?: string): string[] {
  const words = (subtitle || '')
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w.toLowerCase()));

  const tags: string[] = [];
  const seen = new Set<string>();

  for (const word of words) {
    const tag = word.charAt(0).toUpperCase() + word.slice(1);
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length >= 5) break;
  }

  if (category && category !== 'All') {
    const catTag = category.replace(/[^a-zA-Z0-9]+/g, '');
    if (catTag && !seen.has(catTag.toLowerCase())) {
      tags.push(catTag);
    }
  }

  if (tags.length === 0) {
    tags.push('GenZNews');
  }

  return tags.slice(0, 6);
}

const BREAKING_PATTERN =
  /\b(breaking|urgent|just in|live|alert|exclusive|developing|flash)\b/i;

export interface FeedFlags {
  isTrending: boolean;
  isBreaking: boolean;
  isFeatured: boolean;
}

/**
 * Auto-calculate feed display flags.
 * - Breaking: urgency keywords in title/subtitle
 * - Trending: new stories start trending
 * - Featured: becomes hero if none exists yet (or first story)
 */
export function computeFeedFlags(
  title: string,
  subtitle: string,
  existingArticles: { isFeatured?: boolean }[] = [],
  options?: { isUpdate?: boolean; currentlyFeatured?: boolean }
): FeedFlags {
  const text = `${title} ${subtitle}`;
  const isBreaking = BREAKING_PATTERN.test(text);
  const hasFeatured = existingArticles.some((a) => a.isFeatured);

  let isFeatured = false;
  if (options?.isUpdate) {
    // Keep featured status on update unless nothing else is featured
    isFeatured = Boolean(options.currentlyFeatured) || !hasFeatured;
  } else {
    // New article becomes featured only when no hero is set
    isFeatured = !hasFeatured;
  }

  return {
    isTrending: true,
    isBreaking,
    isFeatured,
  };
}
