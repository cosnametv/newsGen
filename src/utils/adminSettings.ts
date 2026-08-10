export const DEFAULT_CATEGORIES = [
  'Politics',
  'Tech & AI',
  'Business',
  'Entertainment',
  'Sports',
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
