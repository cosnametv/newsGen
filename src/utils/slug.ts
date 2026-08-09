/**
 * Generates an automatic slug in the format: /Explore-Google-models-12HFJF
 * cleans title to hyphenated words and appends a 6-character random uppercase alphanumeric ID.
 */
export function generateSlug(title: string, customId?: string): string {
  if (!title || !title.trim()) {
    const randomId = customId || generateRandomCode(6);
    return `/article/Article-${randomId}`;
  }

  // Clean title: replace non-alphanumeric characters with spaces, then split and join with hyphens
  const cleanedTitle = title
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

  const code = customId || generateRandomCode(6);

  // Format as /article/Title-Words-CODE
  return `/article/${cleanedTitle}-${code}`;
}

export function generateRandomCode(length = 6): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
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
