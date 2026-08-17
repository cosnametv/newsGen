import { ensureFreshAdminToken } from './adminAuth';

export type ArticlePerformance = {
  title: string;
  publishedAt: string;
  today: number;
  yesterday: number;
  thisWeek: number;
  sincePublished: number;
};

export async function fetchArticlePerformance(
  id: string
): Promise<{ ok: true; data: ArticlePerformance } | { ok: false; error: string }> {
  const token = await ensureFreshAdminToken();
  if (!token) {
    return { ok: false, error: 'Session expired. Sign in again.' };
  }

  try {
    const res = await fetch(`/api/news/${id}/performance`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as ArticlePerformance & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || 'Could not load performance.',
      };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'Could not load performance.' };
  }
}
