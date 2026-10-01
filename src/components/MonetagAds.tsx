import { useEffect } from 'react';
import { MONETAG } from '../config/ads';

const LOUD_KEY = 'monetag-loud-opened';

function zoneScriptId(zone: string) {
  return `monetag-zone-${zone}`;
}

function installZoneScript(
  zone: string,
  src: string,
  options?: { async?: boolean; cfasync?: false }
) {
  if (document.getElementById(zoneScriptId(zone))) return;
  const script = document.createElement('script');
  script.id = zoneScriptId(zone);
  if (options?.async) script.async = true;
  if (options?.cfasync === false) script.setAttribute('data-cfasync', 'false');
  const parent = [document.documentElement, document.body].filter(Boolean).pop();
  if (!parent) return;
  parent.appendChild(script);
  script.dataset.zone = zone;
  script.src = src;
}

function loudAlreadyOpened() {
  try {
    return sessionStorage.getItem(LOUD_KEY) === '1';
  } catch {
    return false;
  }
}

function markLoudOpened() {
  try {
    sessionStorage.setItem(LOUD_KEY, '1');
  } catch {
    /* private browsing */
  }
}

export function MonetagAds({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return;

    installZoneScript(MONETAG.vignette.zone, MONETAG.vignette.src);
    installZoneScript(MONETAG.inPage.zone, MONETAG.inPage.src);
    installZoneScript(MONETAG.tag.zone, MONETAG.tag.src, {
      async: true,
      cfasync: false,
    });

    if (loudAlreadyOpened()) return;

    const onClick = () => {
      if (loudAlreadyOpened()) return;
      markLoudOpened();
      window.open(MONETAG.loudDirect, '_blank', 'noopener,noreferrer');
      document.removeEventListener('click', onClick, true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [enabled]);

  return null;
}
