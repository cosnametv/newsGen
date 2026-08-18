import { createClient } from '@supabase/supabase-js';
import { ensureFreshAdminToken } from './adminAuth';
import { publicSupabase } from './studioClient';
import { summarizeViewDays, type ViewDayRow } from './viewDays';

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

function edgeAuthConfig(): { url: string; anon: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const anon = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !anon) return null;
  return { url: `${url}/functions/v1/admin-auth`, anon };
}

function supabaseConfig(): { url: string; anon: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const anon = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !anon) return null;
  return { url, anon };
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

  const client = createClient(cfg.url, cfg.anon, {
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

  const rpc = await client.rpc('get_article_performance', {
    p_article_id: id,
  });
  const fromRpc = asPerformance(rpc.data);
  if (!rpc.error && fromRpc) return fromRpc;

  const { data: article, error } = await client
    .from('articles')
    .select('title, views, published_at')
    .eq('id', id)
    .maybeSingle();
  if (error || !article) return null;

  const range = summarizeViewDays([]);
  const daily = await client
    .from('article_view_days')
    .select('day, views')
    .eq('article_id', id)
    .gte('day', range.fromDay);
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
          apikey: edge.anon,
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
