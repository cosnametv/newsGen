import { createClient } from '@supabase/supabase-js';
import { ensureFreshAdminToken } from './adminAuth';
import { publicSupabase } from './studioClient';
import { nairobiDateISO, summarizeViewDays, type ViewDayRow } from './viewDays';
import { isValidSupabaseKey, isValidSupabaseUrl } from './supabaseUrl';

export type ArticlePerformance = {
  title: string;
  publishedAt: string;
  today: number;
  yesterday: number;
  thisWeek: number;
  sincePublished: number;
};

function asPerformance(raw: unknown): ArticlePerformance | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const sincePublished = Number(row.sincePublished);
  if (!Number.isFinite(sincePublished)) return null;
  return {
    title: String(row.title || ''),
    publishedAt: String(row.publishedAt || ''),
    today: Number(row.today) || 0,
    yesterday: Number(row.yesterday) || 0,
    thisWeek: Number(row.thisWeek) || 0,
    sincePublished,
  };
}

function edgeAuthConfig(): { url: string; publishableKey: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const publishableKey = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!isValidSupabaseUrl(url) || !isValidSupabaseKey(publishableKey)) return null;
  return { url: `${url}/functions/v1/admin-auth`, publishableKey };
}

function supabaseConfig(): { url: string; publishableKey: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const publishableKey = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!isValidSupabaseUrl(url) || !isValidSupabaseKey(publishableKey)) return null;
  return { url, publishableKey };
}

function refreshToken(): string | null {
  try {
    return sessionStorage.getItem('genztv_admin_refresh');
  } catch {
    return null;
  }
}

async function performanceFromTables(
  id: string,
  token: string
): Promise<ArticlePerformance | null> {
  const cfg = supabaseConfig();
  if (!cfg) return null;

  const client = createClient(cfg.url, cfg.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const refresh = refreshToken();
  if (refresh) {
    await client.auth.setSession({
      access_token: token,
      refresh_token: refresh,
    });
  }

  const { data: article, error } = await client
    .from('articles')
    .select('title, views, published_at')
    .eq('id', id)
    .maybeSingle();
  if (!error && article) {
    const range = summarizeViewDays([]);
    const daily = await client
      .from('article_view_days')
      .select('day, views')
      .eq('article_id', id)
      .gte('day', range.fromDay);
    if (!daily.error) {
      const stats = summarizeViewDays((daily.data || []) as ViewDayRow[]);
      return {
        title: article.title,
        publishedAt: article.published_at,
        today: stats.today,
        yesterday: stats.yesterday,
        thisWeek: stats.thisWeek,
        sincePublished: article.views || 0,
      };
    }
  }

  const rpc = await client.rpc('get_article_performance', {
    p_article_id: id,
  });
  const fromRpc = asPerformance(rpc.data);
  if (!rpc.error && fromRpc) return fromRpc;

  return null;
}

async function performanceFromPublicArticle(
  id: string
): Promise<ArticlePerformance | null> {
  const db = publicSupabase();
  if (!db) return null;
  const { data: article, error } = await db
    .from('articles')
    .select('title, views, published_at')
    .eq('id', id)
    .maybeSingle();
  if (error || !article) return null;
  return {
    title: article.title,
    publishedAt: article.published_at,
    today: 0,
    yesterday: 0,
    thisWeek: 0,
    sincePublished: article.views || 0,
  };
}

export async function fetchArticlePerformance(
  id: string
): Promise<{ ok: true; data: ArticlePerformance } | { ok: false; error: string }> {
  const token = await ensureFreshAdminToken();
  if (!token) {
    return { ok: false, error: 'Session expired. Sign in again.' };
  }

  const edge = edgeAuthConfig();
  if (edge) {
    try {
      const res = await fetch(edge.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: edge.publishableKey,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'get-performance', articleId: id }),
      });
      const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const parsed = asPerformance(raw.data ?? raw);
      if (res.ok && parsed) return { ok: true, data: parsed };
    } catch {
      /* fall through */
    }
  }

  try {
    const fromDb = await performanceFromTables(id, token);
    if (fromDb) return { ok: true, data: fromDb };
  } catch {
    /* fall through */
  }

  try {
    const res = await fetch(`/api/news/${id}/performance`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as ArticlePerformance & { error?: string };
    const parsed = asPerformance(data);
    if (res.ok && parsed) return { ok: true, data: parsed };
  } catch {
    /* fall through */
  }

  const lifetime = await performanceFromPublicArticle(id);
  if (lifetime) return { ok: true, data: lifetime };

  return { ok: false, error: 'Could not load performance.' };
}

async function todayViewsFromTables(token: string): Promise<number | null> {
  const cfg = supabaseConfig();
  if (!cfg) return null;

  const client = createClient(cfg.url, cfg.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const refresh = refreshToken();
  if (refresh) {
    await client.auth.setSession({
      access_token: token,
      refresh_token: refresh,
    });
  }

  const { data, error } = await client
    .from('article_view_days')
    .select('views')
    .eq('day', nairobiDateISO());
  if (error || !data) return null;
  return data.reduce((sum, row) => sum + (Number(row.views) || 0), 0);
}

export async function fetchSiteTodayViews(): Promise<number> {
  const token = await ensureFreshAdminToken();
  if (!token) return 0;

  try {
    const res = await fetch('/api/news/stats/today', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const raw = (await res.json().catch(() => ({}))) as { today?: unknown };
    const today = Number(raw.today);
    if (res.ok && Number.isFinite(today)) return today;
  } catch {
    /* fall through */
  }

  const edge = edgeAuthConfig();
  if (edge) {
    try {
      const res = await fetch(edge.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: edge.publishableKey,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'get-today-views' }),
      });
      const raw = (await res.json().catch(() => ({}))) as { today?: unknown };
      const today = Number(raw.today);
      if (res.ok && Number.isFinite(today)) return today;
    } catch {
      /* fall through */
    }
  }

  try {
    const fromDb = await todayViewsFromTables(token);
    if (fromDb != null) return fromDb;
  } catch {
    /* ignore */
  }

  return 0;
}
