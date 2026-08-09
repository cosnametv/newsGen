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

const STORAGE_KEY = 'genztv_admin_settings';

export function getDefaultAdminSettings(): AdminSettings {
  return {
    authors: [...DEFAULT_AUTHORS],
    defaultAuthor: DEFAULT_AUTHORS[0],
    categories: [...DEFAULT_CATEGORIES],
  };
}

export function loadAdminSettings(): AdminSettings {
  const defaults = getDefaultAdminSettings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AdminSettings>;
    const authors =
      Array.isArray(parsed.authors) && parsed.authors.length > 0
        ? parsed.authors.map(String).filter(Boolean)
        : defaults.authors;
    const categories =
      Array.isArray(parsed.categories) && parsed.categories.length > 0
        ? parsed.categories.map(String).filter(Boolean)
        : defaults.categories;
    const defaultAuthor =
      parsed.defaultAuthor && authors.includes(parsed.defaultAuthor)
        ? parsed.defaultAuthor
        : authors[0];
    return { authors, defaultAuthor, categories };
  } catch {
    return defaults;
  }
}

export function saveAdminSettings(settings: AdminSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
