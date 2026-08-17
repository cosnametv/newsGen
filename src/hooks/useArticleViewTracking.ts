import { useEffect } from 'react';

const DEDUPE_MS = 2500;

/**
 * Records one page view when an article is opened.
 * A short sessionStorage window avoids React Strict Mode double-counts.
 */
export function useArticleViewTracking(articleId: string | undefined) {
  useEffect(() => {
    if (!articleId) return;

    try {
      const key = `genz_viewed_${articleId}`;
      const last = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - last < DEDUPE_MS) return;
      sessionStorage.setItem(key, String(Date.now()));
    } catch {
      /* ignore */
    }

    fetch(`/api/news/${articleId}/view`, {
      method: 'POST',
      keepalive: true,
    }).catch(() => {});
  }, [articleId]);
}
