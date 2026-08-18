import { publicSupabase } from './studioClient';

/**
 * Increment article views in the database (atomic). Returns the new lifetime total.
 */
export async function recordPublicArticleView(
  articleId: string
): Promise<number | null> {
  const db = publicSupabase();
  if (db) {
    const { data, error } = await db.rpc('record_article_view', {
      p_article_id: articleId,
    });
    if (!error && data != null) {
      const total = Number(data);
      if (Number.isFinite(total)) return total;
    }
  }

  try {
    const res = await fetch(`/api/news/${articleId}/view`, {
      method: 'POST',
      keepalive: true,
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => ({}))) as { views?: number };
    const total = Number(body.views);
    return Number.isFinite(total) ? total : null;
  } catch {
    return null;
  }
}
