import type { Article } from '../types';

/** Normalize text for accent-insensitive, punctuation-free matching. */
function normalizeText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .filter((token) => token.length > 0);
}

/**
 * Bounded Damerau-Levenshtein distance (supports insertions, deletions,
 * substitutions, and adjacent transpositions like "teh" -> "the" or "knyea" -> "kenya").
 * Returns `maxDist + 1` early if strings exceed the threshold.
 */
function editDistanceWithin(a: string, b: string, maxDist: number): number {
  const al = a.length;
  const bl = b.length;
  if (Math.abs(al - bl) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: al + 1 }, () =>
    new Array<number>(bl + 1).fill(0)
  );
  for (let i = 0; i <= al; i++) dp[i][0] = i;
  for (let j = 0; j <= bl; j++) dp[0][j] = j;

  for (let i = 1; i <= al; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[al][bl];
}

function allowedTypos(token: string): number {
  if (token.length <= 2) return 0;
  if (token.length <= 5) return 1;
  return 2;
}

function scoreTokenAgainstWords(token: string, words: string[]): number {
  if (words.length === 0) return 0;
  let best = 0;
  const maxDist = allowedTypos(token);

  for (const word of words) {
    if (word === token) return 10;
    if (token.length >= 2 && word.startsWith(token)) {
      if (best < 8) best = 8;
      continue;
    }
    if (token.length >= 3 && word.includes(token)) {
      if (best < 6) best = 6;
      continue;
    }
    if (word.length >= 4 && token.length >= 4 && token.includes(word)) {
      if (best < 5) best = 5;
      continue;
    }
    if (maxDist > 0 && word.length >= 3) {
      const dist = editDistanceWithin(token, word, maxDist);
      if (dist <= maxDist) {
        const fuzzyScore = dist === 1 ? 4.5 : 3;
        if (best < fuzzyScore) best = fuzzyScore;
      }
    }
  }
  return best;
}

function articleEngagementBoost(article: Article): number {
  return (
    (article.isTrending ? 1_000_000 : 0) +
    (article.isBreaking ? 100_000 : 0) +
    (article.isFeatured ? 50_000 : 0) +
    (article.views || 0) * 10 +
    (article.likes || 0) * 5
  );
}

/**
 * Rank articles matching a query with phrase, prefix, substring, and typo tolerance.
 * Returns only articles that match the query (ordered best match first).
 */
export function rankSearchArticles(articles: Article[], rawQuery: string): Article[] {
  const normQuery = normalizeText(rawQuery);
  if (!normQuery) return articles;

  const queryTokens = normQuery.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return articles;

  const minMatched =
    queryTokens.length <= 2
      ? queryTokens.length
      : Math.ceil(queryTokens.length * 0.65);

  const scored: Array<{ article: Article; score: number }> = [];

  for (const article of articles) {
    const titleNorm = normalizeText(article.title);
    const subtitleNorm = normalizeText(article.subtitle);
    const categoryNorm = normalizeText(article.category);
    const authorNorm = normalizeText(article.author?.name || '');
    const tagsNorm = normalizeText((article.tags || []).join(' '));
    const slugNorm = normalizeText((article.slug || '').replace(/^\/article\//i, ''));

    const titleWords = titleNorm ? titleNorm.split(' ') : [];
    const subtitleWords = subtitleNorm ? subtitleNorm.split(' ') : [];
    const categoryWords = categoryNorm ? categoryNorm.split(' ') : [];
    const authorWords = authorNorm ? authorNorm.split(' ') : [];
    const tagWords = tagsNorm ? tagsNorm.split(' ') : [];
    const slugWords = slugNorm ? slugNorm.split(' ') : [];

    let totalScore = 0;

    // Strong boost for exact phrase matches
    if (titleNorm.includes(normQuery)) totalScore += 45;
    else if (subtitleNorm.includes(normQuery)) totalScore += 22;
    else if (categoryNorm === normQuery) totalScore += 28;
    else if (categoryNorm.includes(normQuery)) totalScore += 18;
    else if (tagsNorm.includes(normQuery)) totalScore += 18;
    else if (authorNorm.includes(normQuery)) totalScore += 16;

    let matchedCount = 0;
    for (const token of queryTokens) {
      const tScore = scoreTokenAgainstWords(token, titleWords) * 3.0;
      const cScore = scoreTokenAgainstWords(token, categoryWords) * 2.2;
      const tagScore = scoreTokenAgainstWords(token, tagWords) * 2.0;
      const aScore = scoreTokenAgainstWords(token, authorWords) * 1.8;
      const sScore = scoreTokenAgainstWords(token, subtitleWords) * 1.4;
      const slScore = scoreTokenAgainstWords(token, slugWords) * 1.0;

      const bestField = Math.max(tScore, cScore, tagScore, aScore, sScore, slScore);
      if (bestField > 0) {
        matchedCount += 1;
        totalScore += bestField;
      }
    }

    // Require enough tokens to match unless we already had a strong phrase hit
    if (matchedCount >= minMatched || totalScore >= 20) {
      // Bonus when every query word matches
      if (matchedCount === queryTokens.length) totalScore += 10;
      scored.push({ article, score: totalScore });
    }
  }

  scored.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.5) return b.score - a.score;
    const byEng = articleEngagementBoost(b.article) - articleEngagementBoost(a.article);
    if (byEng !== 0) return byEng;
    return (
      new Date(b.article.publishedAt).getTime() -
      new Date(a.article.publishedAt).getTime()
    );
  });

  return scored.map((entry) => entry.article);
}

export function articleMatchesQuery(article: Article, rawQuery: string): boolean {
  if (!tokenize(rawQuery).length) return true;
  return rankSearchArticles([article], rawQuery).length > 0;
}
