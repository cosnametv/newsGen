import { useEffect } from 'react';
import { MONETAG, MONETAG_ADS_ENABLED } from '../config/ads';

function zoneScriptId(zone: string) {
  return `monetag-zone-${zone}`;
}

function installZoneScript(zone: string, src: string) {
  if (document.getElementById(zoneScriptId(zone))) return;
  const script = document.createElement('script');
  script.id = zoneScriptId(zone);
  script.async = true;
  const parent = [document.documentElement, document.body].filter(Boolean).pop();
  if (!parent) return;
  parent.appendChild(script);
  script.dataset.zone = zone;
  script.src = src;
}

function removeZoneScript(zone: string) {
  const existing = document.getElementById(zoneScriptId(zone));
  if (existing) existing.remove();
}

export function MonetagAds({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled || !MONETAG_ADS_ENABLED) {
      removeZoneScript(MONETAG.vignette.zone);
      removeZoneScript(MONETAG.inPagePush.zone);
      return;
    }

    installZoneScript(MONETAG.vignette.zone, MONETAG.vignette.src);
    installZoneScript(MONETAG.inPagePush.zone, MONETAG.inPagePush.src);
  }, [enabled]);

  return null;
}
