/** Author / publisher profile URL helpers — e.g. "Paul Mutinda" → "/author/paul-mutinda" */

export const AUTHORS_DIRECTORY_PATH = '/authors';

export function authorSlug(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function authorPath(name: string): string {
  const slug = authorSlug(name);
  return slug ? `/author/${slug}` : AUTHORS_DIRECTORY_PATH;
}

export function isAuthorsDirectoryPath(pathname: string): boolean {
  const clean = (pathname || '').replace(/\/+$/, '') || '/';
  return clean.toLowerCase() === AUTHORS_DIRECTORY_PATH;
}

/** Extract author slug from /author/:slug, or null if not an author profile path. */
export function parseAuthorSlug(pathname: string): string | null {
  const clean = (pathname || '').replace(/\/+$/, '') || '/';
  const match = clean.match(/^\/author\/([^/]+)$/i);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]).trim().toLowerCase() || null;
  } catch {
    return match[1].trim().toLowerCase() || null;
  }
}

export function isAuthorPath(pathname: string): boolean {
  return isAuthorsDirectoryPath(pathname) || parseAuthorSlug(pathname) !== null;
}

/** Build a clean default editorial bio when none is stored in the database. */
export function buildAuthorBio(name: string, role?: string, categories: string[] = []): string {
  const cleanName = String(name || '').trim() || 'GenZ TV Editorial';
  const cleanRole = String(role || 'Staff Writer').trim();
  const beats = categories.slice(0, 3);
  if (beats.length === 0) {
    return `${cleanName} is a ${cleanRole.toLowerCase()} at GenZ TV News covering independent journalism, public interest reporting, and culture across Kenya and East Africa.`;
  }
  const beatList =
    beats.length === 1
      ? beats[0]
      : beats.length === 2
        ? `${beats[0]} and ${beats[1]}`
        : `${beats.slice(0, -1).join(', ')}, and ${beats[beats.length - 1]}`;
  return `${cleanName} is a ${cleanRole.toLowerCase()} at GenZ TV News reporting on ${beatList} across Kenya and East Africa.`;
}
