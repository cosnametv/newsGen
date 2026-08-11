/** Category URL helpers — e.g. "Politics" → "/politics", "Tech & AI" → "/tech-ai" */

export function categorySlug(category: string): string {
  return String(category || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function categoryPath(category: string): string {
  const slug = categorySlug(category);
  return slug ? `/${slug}` : '/';
}

/** Resolve a search query like "sports" or "tech" to a configured category title. */
export function findCategoryByQuery(
  query: string,
  categories: string[]
): string | null {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return null;

  const exact = categories.find((cat) => cat.toLowerCase() === q);
  if (exact) return exact;

  const bySlug = categories.find((cat) => categorySlug(cat) === q.replace(/\s+/g, '-'));
  if (bySlug) return bySlug;

  // Prefix / partial: "tech" → "Tech & AI", "sport" → "Sports"
  const partial = categories.find((cat) => {
    const name = cat.toLowerCase();
    const slug = categorySlug(cat);
    return (
      name.startsWith(q) ||
      slug.startsWith(q) ||
      name.includes(q) ||
      slug.includes(q.replace(/\s+/g, '-'))
    );
  });
  return partial || null;
}

/** Resolve a pathname like /politics to a configured category title. */
export function findCategoryByPath(
  pathname: string,
  categories: string[]
): string | null {
  const clean = (pathname || '').replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/index.html') return null;

  // Categories are single-segment paths only
  const segment = clean.startsWith('/') ? clean.slice(1) : clean;
  if (!segment || segment.includes('/')) return null;

  const needle = segment.toLowerCase();
  return (
    categories.find((cat) => categorySlug(cat) === needle) || null
  );
}
