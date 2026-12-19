import { getSupabaseAdmin } from './supabase';
import {
  addCalendarDays,
  nairobiDateISO,
  summarizeViewDays,
  type ViewDayRow,
} from '../utils/viewDays';

export type ArticlePerformance = {
  title: string;
  publishedAt: string;
  today: number;
  yesterday: number;
  thisWeek: number;
  sincePublished: number;
};

export { nairobiDateISO };

/** Increment lifetime views and today's Nairobi day bucket. */
export async function recordArticleView(id: string): Promise<number | null> {
  const db = getSupabaseAdmin();
  const rpc = await db.rpc('record_article_view', { p_article_id: id });
  if (!rpc.error && rpc.data != null) {
    const total = Number(rpc.data);
    return Number.isFinite(total) ? total : 0;
  }

  // Fallback if the RPC is missing: compare-and-swap so concurrent views retry
  // instead of overwriting the same number.
  for (let attempt = 0; attempt < 12; attempt++) {
    const { data: row, error } = await db
      .from('articles')
      .select('id, views')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!row) return null;

    const expected = row.views || 0;
    const next = expected + 1;
    const { data: updated, error: updateError } = await db
      .from('articles')
      .update({ views: next })
      .eq('id', id)
      .eq('views', expected)
      .select('views')
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) continue;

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

  return null;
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

  const range = summarizeViewDays([]);
  let dayRows: ViewDayRow[] = [];
  const daily = await db
    .from('article_view_days')
    .select('day, views')
    .eq('article_id', id)
    .gte('day', range.fromDay);
  if (!daily.error) {
    dayRows = (daily.data || []) as ViewDayRow[];
  }

  const stats = summarizeViewDays(dayRows);
  return {
    title: article.title,
    publishedAt: article.published_at,
    today: stats.today,
    yesterday: stats.yesterday,
    thisWeek: stats.thisWeek,
    sincePublished: article.views || 0,
  };
}

export async function getSiteTodayViews(): Promise<number> {
  const db = getSupabaseAdmin();
  const today = nairobiDateISO();
  const { data, error } = await db
    .from('article_view_days')
    .select('views')
    .eq('day', today);
  if (error) throw error;
  return (data || []).reduce((sum, row) => sum + (Number(row.views) || 0), 0);
}

/**
 * Sum views from the rolling last 7 Nairobi calendar days per article.
 * Returns an empty map gracefully if the table is unavailable.
 */
export async function getWeeklyViewsByArticle(): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  try {
    const db = getSupabaseAdmin();
    const today = nairobiDateISO();
    const fromDay = addCalendarDays(today, -6);
    const { data, error } = await db
      .from('article_view_days')
      .select('article_id, views')
      .gte('day', fromDay)
      .lte('day', today);
    if (error || !Array.isArray(data)) return totals;
    for (const row of data) {
      const id = String((row as { article_id?: string }).article_id || '');
      const count = Number((row as { views?: number }).views) || 0;
      if (!id || count <= 0) continue;
      totals.set(id, (totals.get(id) || 0) + count);
    }
  } catch {
    // Gracefully fall back if article_view_days migration isn't applied yet
  }
  return totals;
}
