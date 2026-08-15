import { publicSupabase, studioSupabase } from './studioClient';

export const DEFAULT_CATEGORIES = [
  'Politics',
  'Business',
  'Tech & AI',
  'Sports',
  'Global',
] as const;

export const DEFAULT_AUTHORS = ['Kevine Omondi', 'GenZ TV Editorial'] as const;

export interface AdminSettings {
  authors: string[];
  defaultAuthor: string;
  categories: string[];
}

export function getDefaultAdminSettings(): AdminSettings {
  return {
    authors: [...DEFAULT_AUTHORS],
    defaultAuthor: DEFAULT_AUTHORS[0],
    categories: [...DEFAULT_CATEGORIES],
  };
}

export async function fetchAdminSettings(): Promise<AdminSettings> {
  const defaults = getDefaultAdminSettings();
  try {
    const db = publicSupabase();
    if (db) {
      const { data, error } = await db
        .from('site_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (!error && data) {
        const authors =
          Array.isArray(data.authors) && data.authors.length > 0
            ? data.authors.map(String).filter(Boolean)
            : defaults.authors;
        const categories =
          Array.isArray(data.categories) && data.categories.length > 0
            ? data.categories.map(String).filter(Boolean)
            : defaults.categories;
        const defaultAuthor =
          data.default_author && authors.includes(data.default_author)
            ? data.default_author
            : authors[0];
        return { authors, defaultAuthor, categories };
      }
    }
    const res = await fetch('/api/settings');
    if (!res.ok) return defaults;
    const data = await res.json();
    const authors =
      Array.isArray(data.authors) && data.authors.length > 0
        ? data.authors.map(String).filter(Boolean)
        : defaults.authors;
    const categories =
      Array.isArray(data.categories) && data.categories.length > 0
        ? data.categories.map(String).filter(Boolean)
        : defaults.categories;
    const defaultAuthor =
      data.defaultAuthor && authors.includes(data.defaultAuthor)
        ? data.defaultAuthor
        : authors[0];
    return { authors, defaultAuthor, categories };
  } catch {
    return defaults;
  }
}

export async function persistAdminSettings(
  settings: AdminSettings,
  authHeaders: HeadersInit = {}
): Promise<AdminSettings> {
  const db = studioSupabase();
  if (db) {
    const { data, error } = await db
      .from('site_settings')
      .upsert({
        id: 'default',
        authors: settings.authors,
        default_author: settings.defaultAuthor,
        categories: settings.categories,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return {
      authors: data.authors,
      defaultAuthor: data.default_author,
      categories: data.categories,
    };
  }
  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(settings),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to save settings');
  }
  return {
    authors: data.authors,
    defaultAuthor: data.defaultAuthor,
    categories: data.categories,
  };
}

/** Sync helper for older call sites — prefer fetchAdminSettings. */
export function loadAdminSettings(): AdminSettings {
  return getDefaultAdminSettings();
}

/** @deprecated Settings persist via API now. */
export function saveAdminSettings(_settings: AdminSettings): void {
  // no-op: use persistAdminSettings
}
