import { useEffect, useRef } from 'react';
import { recordPublicArticleView } from '../utils/recordArticleView';

/** Share in-flight RPCs so React Strict Mode does not double-count. Cleared on refresh. */
const inFlight = new Map<string, Promise<number | null>>();

function recordOnce(articleId: string): Promise<number | null> {
  const existing = inFlight.get(articleId);
  if (existing) return existing;
  const pending = recordPublicArticleView(articleId).finally(() => {
    inFlight.delete(articleId);
  });
  inFlight.set(articleId, pending);
  return pending;
}

/**
 * Records one view per page load (including refresh). Concurrent viewers each
 * increment in the database, so counts are not overwritten.
 */
export function useArticleViewTracking(
  articleId: string | undefined,
  onRecorded?: (views: number) => void
) {
  const onRecordedRef = useRef(onRecorded);
  onRecordedRef.current = onRecorded;

  useEffect(() => {
    if (!articleId) return;
    let active = true;
    recordOnce(articleId).then((views) => {
      if (!active || views == null) return;
      onRecordedRef.current?.(views);
    });
    return () => {
      active = false;
    };
  }, [articleId]);
}
