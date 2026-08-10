import { useEffect, useRef } from 'react';

const TICK_MS = 1000;
const FLUSH_EVERY_SEC = 15;
const MAX_SECONDS_PER_FLUSH = 120;

/**
 * Tracks visible time spent on an article and reports it to the API
 * so trending can use views + reading dwell time.
 */
export function useArticleReadTracking(articleId: string | undefined) {
  const accumulatedRef = useRef(0);
  const sentRef = useRef(0);
  const articleIdRef = useRef(articleId);

  useEffect(() => {
    articleIdRef.current = articleId;
    accumulatedRef.current = 0;
    sentRef.current = 0;
  }, [articleId]);

  useEffect(() => {
    if (!articleId) return;

    const flush = (force = false) => {
      const id = articleIdRef.current;
      if (!id) return;

      const pending = accumulatedRef.current - sentRef.current;
      if (pending < 1) return;
      if (!force && pending < FLUSH_EVERY_SEC) return;

      const seconds = Math.min(MAX_SECONDS_PER_FLUSH, Math.floor(pending));
      if (seconds < 1) return;

      sentRef.current += seconds;
      const body = JSON.stringify({ seconds });

      if (force && typeof navigator !== 'undefined' && navigator.sendBeacon) {
        const blob = new Blob([body], { type: 'application/json' });
        navigator.sendBeacon(`/api/news/${id}/engagement`, blob);
        return;
      }

      fetch(`/api/news/${id}/engagement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: force,
      }).catch(() => {});
    };

    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        accumulatedRef.current += 1;
        flush(false);
      }
    }, TICK_MS);

    const onHide = () => {
      if (document.visibilityState === 'hidden') flush(true);
    };

    const onUnload = () => flush(true);

    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onUnload);

    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onUnload);
      flush(true);
    };
  }, [articleId]);
}
