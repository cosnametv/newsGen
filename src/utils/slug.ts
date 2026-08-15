/**
 * Generates an automatic slug in the format: /article/explore-google-models-12HFJF
 * Uses the first 5–7 title words, then a 6-character random uppercase ID.
 */
import crypto from 'crypto';

const SLUG_WORD_MAX = 7;

export function generateSlug(title: string, customId?: string): string {
  const code = customId || generateRandomCode(6);

  if (!title || !title.trim()) {
    return `/article/article-${code}`;
  }

  const words = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, SLUG_WORD_MAX);

  const cleanedTitle = words.join('-');

  return `/article/${cleanedTitle || 'article'}-${code}`;
}

export function generateRandomCode(length = 6): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(bytes[i] % chars.length);
  }
  return result;
}

export function normalizeSlug(slug: string): string {
  if (!slug) return '';
  let clean = slug.trim();
  if (!clean.startsWith('/')) {
    clean = '/' + clean;
  }
  return clean;
}
