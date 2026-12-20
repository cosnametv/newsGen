/**
 * Monetag ad configuration.
 * Set MONETAG_ADS_ENABLED to false to disable both Monetag ads completely.
 * Set MONETAG_ADS_ENABLED to true to show both ads (vignette + in-page push).
 */
export const MONETAG_ADS_ENABLED = true;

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
