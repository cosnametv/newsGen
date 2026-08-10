const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'that', 'this',
  'these', 'those', 'it', 'its', 'into', 'over', 'under', 'after', 'before', 'about',
  'across', 'via', 'will', 'can', 'has', 'have', 'had', 'their', 'our', 'your', 'new',
  'more', 'than', 'how', 'what', 'when', 'where', 'who', 'why', 'amid', 'amidst',
  'they', 'them', 'then', 'there', 'here', 'also', 'just', 'only', 'such', 'some',
  'any', 'all', 'each', 'every', 'both', 'few', 'most', 'other', 'into', 'out',
  'up', 'down', 'off', 'again', 'further', 'once', 'very', 'too', 'so', 'not',
  'no', 'nor', 'don', 'does', 'did', 'doing', 'been', 'beenn', 'would', 'could',
  'should', 'may', 'might', 'must', 'shall', 'being', 'been', 'while',
  'during', 'through', 'between', 'against', 'above', 'below', 'title', 'subtitle',
  'heading', 'bold', 'roman', 'caps', 'quote', 'text',
]);

function tokenize(text: string): string[] {
  return (text || '')
    .replace(/\[\/?(?:title|subtitle|heading|bold|roman|caps|quote)\]/gi, ' ')
    .replace(/^#{1,6}\s+/gm, ' ')
    .replace(/\*\*|\*|!!|>/g, ' ')
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w.toLowerCase()));
}

function toTag(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Derive tags from the full pasted/written text (title, subtitle, body).
 * Prefers frequent meaningful words across the entire document, not only the first line.
 */
export function generateTagsFromText(
  text: string,
  category?: string,
  maxTags = 4
): string[] {
  const words = tokenize(text);
  const counts = new Map<string, { tag: string; count: number; firstIndex: number }>();

  words.forEach((word, index) => {
    const key = word.toLowerCase();
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
      return;
    }
    counts.set(key, { tag: toTag(word), count: 1, firstIndex: index });
  });

  const ranked = [...counts.values()].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.firstIndex - b.firstIndex;
  });

  const tags: string[] = [];
  const seen = new Set<string>();

  for (const item of ranked) {
    const key = item.tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(item.tag);
    if (tags.length >= maxTags - (category && category !== 'All' ? 1 : 0)) break;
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

  return tags.slice(0, maxTags);
}

/** @deprecated Prefer generateTagsFromText — kept for callers that only have a summary. */
export function generateTagsFromSubtitle(subtitle: string, category?: string): string[] {
  return generateTagsFromText(subtitle, category);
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
 * - Featured: becomes hero if none exists yet (or first story)
 * - Trending is computed separately from views + reading time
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
    isTrending: false,
    isBreaking,
    isFeatured,
  };
}
