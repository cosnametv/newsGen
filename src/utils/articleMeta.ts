const STOP_WORDS = new Set([
  // Articles, conjunctions, prepositions, determiners
  'a', 'an', 'the', 'and', 'or', 'but', 'nor', 'yet', 'so', 'for',
  'in', 'on', 'at', 'to', 'of', 'with', 'by', 'from', 'as', 'into',
  'onto', 'upon', 'over', 'under', 'after', 'before', 'about', 'around',
  'across', 'via', 'per', 'amid', 'amidst', 'during', 'through', 'between',
  'among', 'against', 'above', 'below', 'within', 'without', 'since', 'until',
  'near', 'off', 'away', 'out', 'up', 'down', 'like', 'than', 'toward', 'towards',
  'that', 'this', 'these', 'those', 'such', 'some', 'any', 'all', 'each',
  'every', 'both', 'few', 'many', 'much', 'more', 'most', 'other', 'another',
  'same', 'own', 'several', 'various',
  // Pronouns
  'i', 'me', 'my', 'mine', 'myself',
  'you', 'your', 'yours', 'yourself', 'yourselves',
  'he', 'him', 'his', 'himself',
  'she', 'her', 'hers', 'herself',
  'it', 'its', 'itself',
  'we', 'us', 'our', 'ours', 'ourselves',
  'they', 'them', 'their', 'theirs', 'themselves',
  'who', 'whom', 'whose', 'which', 'what', 'whatever', 'whoever',
  // Auxiliaries & common verbs
  'is', 'are', 'was', 'were', 'be', 'been', 'beenn', 'being',
  'has', 'have', 'had', 'having',
  'do', 'does', 'did', 'doing', 'done',
  'will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must',
  'say', 'said', 'says', 'saying', 'tell', 'told', 'tells', 'ask', 'asked',
  'add', 'added', 'note', 'noted', 'state', 'stated', 'spoke', 'speak', 'speaks',
  'call', 'called', 'make', 'makes', 'made', 'making', 'take', 'takes', 'took', 'taken',
  'give', 'gives', 'gave', 'given', 'get', 'gets', 'got', 'getting',
  'come', 'comes', 'came', 'go', 'goes', 'went', 'going', 'gone',
  'keep', 'keeps', 'kept', 'know', 'knows', 'knew', 'known',
  'see', 'sees', 'saw', 'seen', 'look', 'looks', 'looked', 'looking',
  'want', 'wants', 'wanted', 'need', 'needs', 'needed',
  'work', 'works', 'worked', 'working', 'use', 'used', 'using',
  'show', 'shows', 'showed', 'set', 'sets', 'put', 'puts', 'let', 'lets',
  'mean', 'means', 'meant', 'become', 'became', 'begin', 'began', 'end', 'ended',
  'part', 'parts', 'left', 'right', 'read', 'watch', 'click', 'share',
  // Adverbs, negation & discourse fillers
  'not', 'no', 'never', 'always', 'often', 'ever', 'also', 'just', 'only',
  'even', 'still', 'yet', 'already', 'very', 'too', 'well', 'now', 'then',
  'here', 'there', 'where', 'when', 'why', 'how', 'while', 'again', 'further',
  'once', 'back', 'however', 'despite', 'although', 'though', 'because',
  'according', 'following', 'including', 'whether', 'either', 'neither',
  'nothing', 'something', 'anything', 'everything', 'someone', 'anyone', 'everyone',
  // Generic newsroom/time words that make poor topic labels
  'new', 'old', 'big', 'high', 'low', 'long', 'short', 'good', 'best', 'bad',
  'first', 'last', 'next', 'top', 'key', 'main', 'major', 'minor', 'late', 'early',
  'time', 'times', 'year', 'years', 'month', 'months', 'week', 'weeks',
  'day', 'days', 'today', 'yesterday', 'tomorrow', 'night', 'morning', 'hours', 'hour',
  'people', 'person', 'man', 'men', 'woman', 'women', 'way', 'ways', 'thing', 'things',
  'case', 'cases', 'fact', 'point', 'side', 'lot', 'lots', 'number', 'group',
  'news', 'story', 'stories', 'report', 'reports', 'reported', 'statement', 'statements',
  'issue', 'issues', 'matter', 'matters', 'photo', 'image', 'video', 'caption',
  'former', 'current', 'recent', 'recently', 'local', 'national', 'general', 'public',
  'official', 'officials', 'leader', 'leaders', 'member', 'members', 'source', 'sources',
  // Editor formatting tokens
  'title', 'subtitle', 'heading', 'bold', 'roman', 'caps', 'quote', 'text',
  'genznews', 'http', 'https', 'www', 'com',
]);

function normalizeStem(word: string): string {
  const lower = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!lower) return '';
  if (lower.startsWith('politic')) return 'politic';
  if (lower.startsWith('econom')) return 'econom';
  if (lower.startsWith('elect')) return 'elect';
  if (lower.startsWith('govern')) return 'govern';
  if (lower.startsWith('parliam')) return 'parliam';
  if (lower.startsWith('corrupt')) return 'corrupt';
  if (lower.startsWith('educat')) return 'educat';
  if (lower.startsWith('health')) return 'health';
  if (lower.startsWith('secur')) return 'secur';
  if (lower.startsWith('investigat')) return 'investigat';
  if (lower.startsWith('celebrat')) return 'celebrat';
  if (lower.startsWith('protest')) return 'protest';
  if (lower.endsWith('ies') && lower.length > 4) return `${lower.slice(0, -3)}y`;
  if (lower.endsWith('ing') && lower.length > 6) return lower.slice(0, -3);
  if (lower.endsWith('ed') && lower.length > 5) return lower.slice(0, -2);
  if (lower.endsWith('es') && lower.length > 5) return lower.slice(0, -2);
  if (lower.endsWith('s') && !lower.endsWith('ss') && lower.length > 4) {
    return lower.slice(0, -1);
  }
  return lower;
}

function isUsableTopicWord(raw: string): boolean {
  const clean = raw.trim().replace(/^[-']+|[-']+$/g, '');
  if (clean.length < 3) return false;
  if (/^\d+$/.test(clean)) return false;
  if (/^[a-z]*\d+[a-z\d]*$/i.test(clean) && clean.length <= 5) return false;
  return !STOP_WORDS.has(clean.toLowerCase());
}

function tokenizeWithMeta(text: string): Array<{ word: string; isMidSentenceCap: boolean }> {
  const cleaned = (text || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\[\/?(?:title|subtitle|heading|bold|roman|caps|quote)\]/gi, ' ')
    .replace(/^#{1,6}\s+/gm, ' ')
    .replace(/\*\*|\*|!!|>/g, ' ')
    .replace(/[’']s\b/gi, '');

  const out: Array<{ word: string; isMidSentenceCap: boolean }> = [];
  const sentences = cleaned.split(/[.!?\n]+/);

  for (const sentence of sentences) {
    const rawTokens = sentence
      .replace(/[^\w\s-]/g, ' ')
      .split(/\s+/)
      .map((w) => w.trim().replace(/^[-]+|[-]+$/g, ''))
      .filter(Boolean);

    rawTokens.forEach((word, idx) => {
      if (!isUsableTopicWord(word)) return;
      const isCap = /^[A-Z][a-z]{2,}/.test(word) || /^[A-Z]{2,6}$/.test(word);
      out.push({ word, isMidSentenceCap: idx > 0 && isCap });
    });
  }

  return out;
}

function toTag(word: string): string {
  if (/^[A-Z]{2,6}$/.test(word)) return word;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * Derive clean, non-redundant topics from title, subtitle, and body.
 * Filters pronouns/filler words, collapses stem variants (e.g. Political vs Politics),
 * and favors proper nouns and recurring topical keywords.
 */
export function generateTagsFromText(
  text: string,
  category?: string,
  maxTags = 4
): string[] {
  const tokens = tokenizeWithMeta(text);
  const categoryClean = category && category !== 'All'
    ? category.replace(/[^a-zA-Z0-9\s&]+/g, '').trim()
    : '';
  const categoryStems = new Set(
    categoryClean
      .split(/[\s&]+/)
      .map((w) => normalizeStem(w))
      .filter((s) => s.length >= 3)
  );

  const buckets = new Map<
    string,
    { tag: string; count: number; properHits: number; firstIndex: number }
  >();

  tokens.forEach(({ word, isMidSentenceCap }, index) => {
    const stem = normalizeStem(word);
    if (!stem || stem.length < 3) return;
    if (categoryStems.has(stem)) return;

    const existing = buckets.get(stem);
    if (existing) {
      existing.count += 1;
      if (isMidSentenceCap) existing.properHits += 1;
      // Prefer proper-cased form (e.g. "Wanga" or "IEBC") over lowercase
      if (isMidSentenceCap && existing.properHits === 1) {
        existing.tag = toTag(word);
      }
      return;
    }
    buckets.set(stem, {
      tag: toTag(word),
      count: 1,
      properHits: isMidSentenceCap ? 1 : 0,
      firstIndex: index,
    });
  });

  const ranked = [...buckets.values()].sort((a, b) => {
    const scoreA = a.count * 2 + (a.properHits > 0 ? 3 : 0);
    const scoreB = b.count * 2 + (b.properHits > 0 ? 3 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    if (b.count !== a.count) return b.count - a.count;
    return a.firstIndex - b.firstIndex;
  });

  const reserveCategory = categoryClean ? 1 : 0;
  const maxBodyTags = Math.max(1, maxTags - reserveCategory);
  const tags: string[] = [];
  const seenStems = new Set<string>(categoryStems);

  for (const item of ranked) {
    const stem = normalizeStem(item.tag);
    if (!stem || seenStems.has(stem)) continue;
    seenStems.add(stem);
    tags.push(item.tag);
    if (tags.length >= maxBodyTags) break;
  }

  if (categoryClean) {
    const catLabel = categoryClean.split(/[\s&]+/).filter(Boolean).length === 1
      ? categoryClean
      : categoryClean.replace(/[^a-zA-Z0-9]+/g, '');
    if (catLabel) {
      tags.push(catLabel);
    }
  }

  if (tags.length === 0) {
    tags.push('Kenya');
  }

  return tags.slice(0, maxTags);
}

/**
 * Filter already-saved tags for display so legacy junk pronouns (e.g. "Her")
 * or stem duplicates (e.g. "Political · Politics") never clutter the article page.
 */
export function cleanDisplayTags(
  tags: string[] | undefined,
  category?: string,
  maxTags = 4
): string[] {
  if (!Array.isArray(tags) || tags.length === 0) return [];
  const catStem = category ? normalizeStem(category.replace(/[^a-zA-Z0-9]+/g, '')) : '';
  const out: string[] = [];
  const seen = new Set<string>();

  for (const raw of tags) {
    const clean = String(raw || '').replace(/^#/, '').trim();
    if (!isUsableTopicWord(clean)) continue;
    const stem = normalizeStem(clean);
    if (!stem || seen.has(stem)) continue;
    // Skip adjective variant if the exact category tag itself is already in tags
    if (
      catStem &&
      stem === catStem &&
      clean.toLowerCase() !== String(category || '').toLowerCase() &&
      tags.some((t) => String(t || '').replace(/^#/, '').trim().toLowerCase() === String(category || '').toLowerCase())
    ) {
      continue;
    }
    seen.add(stem);
    out.push(clean);
    if (out.length >= maxTags) break;
  }
  return out;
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
