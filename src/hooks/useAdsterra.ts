import { useEffect } from 'react';
import { ADSTERRA } from '../config/ads';

function ensureScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const script = document.createElement('script');
  script.src = src;
  script.async = true;
  script.dataset.adsterra = 'global';
  document.body.appendChild(script);
}

/** Popunder + social bar on the public site only. */
export function useAdsterra(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    ensureScript(ADSTERRA.popunder);
    ensureScript(ADSTERRA.socialBar);
  }, [enabled]);
}
