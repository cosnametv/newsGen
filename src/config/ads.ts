/**
 * Ad configuration.
 * Overlay / vignette / in-page-push popups are disabled by default to comply
 * with Google AdSense policies and Better Ads Standards.
 */
export const INTRUSIVE_OVERLAYS_ENABLED = false;

export const MONETAG = {
  vignette: {
    zone: '11582149',
    src: 'https://n6wxm.com/vignette.min.js',
  },
  inPagePush: {
    zone: '11582143',
    src: 'https://nap5k.com/tag.min.js',
  },
} as const;
