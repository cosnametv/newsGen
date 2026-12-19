import { publicSupabase } from './studioClient';
import { ensureFreshAdminToken } from './adminAuth';
import { isValidSupabaseKey, isValidSupabaseUrl } from './supabaseUrl';

export const DEFAULT_CATEGORIES = [
  'Politics',
  'Business',
  'Tech & AI',
  'Sports',
  'Global',
] as const;

export const DEFAULT_AUTHORS = ['Kevine Omondi', 'GenZ TV Editorial'] as const;

const SETTINGS_CACHE_KEY = 'genztv_settings_cache_v1';
const SETTINGS_CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 24;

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

function isSettingsShape(value: unknown): value is AdminSettings {
  if (!value || typeof value !== 'object') return false;
  const row = value as AdminSettings;
  return (
    Array.isArray(row.authors) &&
    row.authors.length > 0 &&
    row.authors.every((a) => typeof a === 'string' && a.trim()) &&
    Array.isArray(row.categories) &&
    row.categories.length > 0 &&
    row.categories.every((c) => typeof c === 'string' && c.trim()) &&
    typeof row.defaultAuthor === 'string'
  );
}

function normalizeSettings(
  authors: string[],
  categories: string[],
  defaultAuthor: string
): AdminSettings {
  const nextAuthors = authors.map(String).map((a) => a.trim()).filter(Boolean);
  const nextCategories = categories
    .map(String)
    .map((c) => c.trim())
    .filter(Boolean);
  return {
    authors: nextAuthors,
    categories: nextCategories,
    defaultAuthor: nextAuthors.includes(defaultAuthor)
      ? defaultAuthor
      : nextAuthors[0] || '',
  };
}

export function loadSettingsCache(): AdminSettings | null {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; settings?: unknown };
    if (
      !parsed ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > SETTINGS_CACHE_MAX_AGE_MS ||
      !isSettingsShape(parsed.settings)
    ) {
      localStorage.removeItem(SETTINGS_CACHE_KEY);
      return null;
    }
    return normalizeSettings(
      parsed.settings.authors,
      parsed.settings.categories,
      parsed.settings.defaultAuthor
    );
  } catch {
    return null;
  }
}

export function saveSettingsCache(settings: AdminSettings): void {
  if (!isSettingsShape(settings)) return;
  try {
    localStorage.setItem(
      SETTINGS_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), settings })
    );
  } catch {
    // Quota / private mode — ignore
  }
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
        const saved = { authors, defaultAuthor, categories };
        saveSettingsCache(saved);
        return saved;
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
    const saved = { authors, defaultAuthor, categories };
    saveSettingsCache(saved);
    return saved;
  } catch {
    return defaults;
  }
}

function readSavedSettings(data: Record<string, unknown>): AdminSettings | null {
  const authors = Array.isArray(data.authors)
    ? data.authors.map(String).filter(Boolean)
    : null;
  const categories = Array.isArray(data.categories)
    ? data.categories.map(String).filter(Boolean)
    : null;
  if (!authors?.length || !categories?.length) return null;
  const defaultRaw = String(data.defaultAuthor || data.default_author || '');
  return {
    authors,
    categories,
    defaultAuthor: authors.includes(defaultRaw) ? defaultRaw : authors[0],
  };
}

export async function persistAdminSettings(
  settings: AdminSettings,
  authHeaders: HeadersInit = {}
): Promise<AdminSettings> {
  const token = await ensureFreshAdminToken();
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const publishableKey = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

  // Production: secret-key write via admin-auth (browser RLS cannot update settings)
  if (isValidSupabaseUrl(url) && isValidSupabaseKey(publishableKey) && token) {
    try {
      const res = await fetch(`${url}/functions/v1/admin-auth`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: publishableKey,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'save-settings',
          authors: settings.authors,
          defaultAuthor: settings.defaultAuthor,
          categories: settings.categories,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok) {
        const saved = readSavedSettings(data);
        if (saved) {
          saveSettingsCache(saved);
          return saved;
        }
      }
      const message = String(data.error || '');
      if (res.status === 401) {
        throw new Error(message || 'Session expired. Please sign in again.');
      }
      if (message && !/unknown action/i.test(message)) {
        throw new Error(message);
      }
    } catch (err) {
      if (err instanceof Error && !/failed to fetch|networkerror/i.test(err.message)) {
        throw err;
      }
    }
  }

  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(settings),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data.error || 'Failed to save settings'));
  }
  const saved = readSavedSettings(data);
  if (!saved) throw new Error('Failed to save settings');
  saveSettingsCache(saved);
  return saved;
}

/** Sync helper for older call sites — prefer fetchAdminSettings. */
export function loadAdminSettings(): AdminSettings {
  return getDefaultAdminSettings();
}

/** @deprecated Settings persist via API now. */
export function saveAdminSettings(_settings: AdminSettings): void {
  // no-op: use persistAdminSettings
}
