import { getSupabaseAdmin } from './supabase';

const NAIROBI = 'Africa/Nairobi';

export type ArticlePerformance = {
  title: string;
  publishedAt: string;
  today: number;
  yesterday: number;
  thisWeek: number;
  sincePublished: number;
};

export function nairobiDateISO(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: NAIROBI,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addCalendarDays(iso: string, delta: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + delta));
  return next.toISOString().slice(0, 10);
}

/** Monday of the ISO week for a YYYY-MM-DD calendar date. */
export function mondayOfWeek(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const dow = utc.getUTCDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  return addCalendarDays(iso, offset);
}

function dayKey(value: unknown): string {
  return String(value || '').slice(0, 10);
}

/** Increment lifetime views and today's Nairobi day bucket. */
export async function recordArticleView(id: string): Promise<number | null> {
  const db = getSupabaseAdmin();
  const rpc = await db.rpc('record_article_view', { p_article_id: id });
  if (!rpc.error && rpc.data != null) {
    const total = Number(rpc.data);
    return Number.isFinite(total) ? total : 0;
  }

  const { data: row, error } = await db
    .from('articles')
    .select('id, views')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!row) return null;

  const next = (row.views || 0) + 1;
  const { error: updateError } = await db
    .from('articles')
    .update({ views: next })
    .eq('id', id);
  if (updateError) throw updateError;

  const day = nairobiDateISO();
  const existing = await db
    .from('article_view_days')
    .select('views')
    .eq('article_id', id)
    .eq('day', day)
    .maybeSingle();
  if (!existing.error) {
    await db.from('article_view_days').upsert({
      article_id: id,
      day,
      views: (existing.data?.views || 0) + 1,
    });
  }

  return next;
}

export async function getArticlePerformance(
  id: string
): Promise<ArticlePerformance | null> {
  const db = getSupabaseAdmin();
  const { data: article, error } = await db
    .from('articles')
    .select('id, title, views, published_at')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!article) return null;

  const today = nairobiDateISO();
  const yesterday = addCalendarDays(today, -1);
  const weekStart = mondayOfWeek(today);
  const fromDay = yesterday < weekStart ? yesterday : weekStart;

  let dayRows: Array<{ day: string; views: number }> = [];
  const daily = await db
    .from('article_view_days')
    .select('day, views')
    .eq('article_id', id)
    .gte('day', fromDay);
  if (!daily.error) {
    dayRows = (daily.data || []) as Array<{ day: string; views: number }>;
  }

  const byDay = new Map(
    dayRows.map((row) => [dayKey(row.day), Number(row.views) || 0])
  );
  const thisWeek = dayRows
    .filter((row) => dayKey(row.day) >= weekStart && dayKey(row.day) <= today)
    .reduce((sum, row) => sum + (Number(row.views) || 0), 0);

  return {
    title: article.title,
    publishedAt: article.published_at,
    today: byDay.get(today) || 0,
    yesterday: byDay.get(yesterday) || 0,
    thisWeek,
    sincePublished: article.views || 0,
  };
}
