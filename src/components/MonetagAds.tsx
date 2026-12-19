import { useEffect } from 'react';
import { INTRUSIVE_OVERLAYS_ENABLED, MONETAG } from '../config/ads';

function zoneScriptId(zone: string) {
  return `monetag-zone-${zone}`;
}

function installZoneScript(zone: string, src: string) {
  if (document.getElementById(zoneScriptId(zone))) return;
  const script = document.createElement('script');
  script.id = zoneScriptId(zone);
  const parent = [document.documentElement, document.body].filter(Boolean).pop();
  if (!parent) return;
  parent.appendChild(script);
  script.dataset.zone = zone;
  script.src = src;
}

export function MonetagAds({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled || !INTRUSIVE_OVERLAYS_ENABLED) return;
    installZoneScript(MONETAG.vignette.zone, MONETAG.vignette.src);
    installZoneScript(MONETAG.inPagePush.zone, MONETAG.inPagePush.src);
  }, [enabled]);

  return null;
}
