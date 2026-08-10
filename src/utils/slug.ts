/**
 * Generates an automatic slug in the format: /article/explore-google-models-12HFJF
 * Cleans title to hyphenated lowercase words and appends a 6-character random uppercase ID.
 */
import crypto from 'crypto';

export function generateSlug(title: string, customId?: string): string {
  if (!title || !title.trim()) {
    const randomId = customId || generateRandomCode(6);
    return `/article/article-${randomId}`;
  }

  // Clean title: alphanumeric only, hyphenated, always lowercase (never ALL CAPS)
  const cleanedTitle = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const code = customId || generateRandomCode(6);

  // Format as /article/title-words-CODE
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
