import { useEffect } from 'react';

const ADS = [
  { zone: '11582149', src: 'https://n6wxm.com/vignette.min.js' },
  { zone: '11582143', src: 'https://nap5k.com/tag.min.js' },
] as const;

const AD_HOSTS = ['n6wxm.com', 'nap5k.com'];
const OLD_AD_HOSTS = ['quge5.com', '3nbf4.com', '5gvci.com'];
const ALL_HOSTS = [...AD_HOSTS, ...OLD_AD_HOSTS];

function hostSelector(attr: 'src' | 'href') {
  return ALL_HOSTS.map((host) => `[${attr}*="${host}"]`).join(', ');
}

function monetagNodes(): Element[] {
  return [
    ...document.querySelectorAll(`script${hostSelector('src')}`),
    ...document.querySelectorAll(
      ADS.map((ad) => `script[data-zone="${ad.zone}"]`).join(', ')
    ),
    ...document.querySelectorAll(
      `iframe${hostSelector('src')}, iframe[src*="monetag"], iframe[src*="adocean"], iframe[src*="propeller"]`
    ),
  ];
}

function loadMonetag() {
  const parent = [document.documentElement, document.body].filter(Boolean).pop();
  if (!parent) return;

  for (const ad of ADS) {
    if (document.querySelector(`script[data-zone="${ad.zone}"]`)) continue;
    const script = document.createElement('script');
    script.dataset.zone = ad.zone;
    script.src = ad.src;
    parent.appendChild(script);
  }
}

function unloadMonetag() {
  monetagNodes().forEach((el) => el.remove());
}

async function unregisterOldMonetagSw() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      regs.map((reg) => {
        const url =
          reg.active?.scriptURL ||
          reg.waiting?.scriptURL ||
          reg.installing?.scriptURL ||
          '';
        if (
          url.includes('/sw.js') ||
          OLD_AD_HOSTS.some((host) => url.includes(host))
        ) {
          return reg.unregister();
        }
        return Promise.resolve(false);
      })
    );
  } catch {
    /* ignore */
  }
}

/** Monetag on the public site only, and only when SITE.enableThirdPartyAds is true. */
export function useMonetagAds(enabled: boolean) {
  useEffect(() => {
    document.documentElement.classList.toggle('no-monetag', !enabled);
    void unregisterOldMonetagSw();
    if (enabled) {
      loadMonetag();
      return;
    }
    unloadMonetag();
  }, [enabled]);
}
