import { useEffect } from 'react';
import { MONETAG } from '../config/ads';

function zoneScriptId(zone: string) {
  return `monetag-zone-${zone}`;
}

/** Matches Monetag's install snippet: append the tag, then set zone and src. */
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

/**
 * Vignette and in-page banner only. Both stay on the page until the reader
 * clicks the ad. The loud direct link and the extra tag are not loaded,
 * so a normal click does not open another tab.
 */
export function MonetagAds({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return;

    installZoneScript(MONETAG.vignette.zone, MONETAG.vignette.src);
    installZoneScript(MONETAG.inPage.zone, MONETAG.inPage.src);
  }, [enabled]);

  return null;
}
