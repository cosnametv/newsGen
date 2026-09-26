/** Adsterra units used on the public site (never in studio). */

export const ADSTERRA = {
  popunder:
    'https://pl31518203.profitableratecpmnetwork.com/db/a4/a1/dba4a1a440922119d639a60b5d2d9c27.js',
  native: {
    src: 'https://pl31518204.profitableratecpmnetwork.com/7cd908ac157785c96d48a8c5f975e0b3/invoke.js',
    containerId: 'container-7cd908ac157785c96d48a8c5f975e0b3',
  },
  socialBar:
    'https://pl31518205.profitableratecpmnetwork.com/3c/d3/1d/3cd31da23e7ef74543dd98095535482c.js',
  banners: {
    skyscraper: {
      key: 'a28c44f19338cad511bb70090784e0d9',
      width: 160,
      height: 300,
    },
    leaderboard: {
      key: '7471bb06d7cc7a7a2eea39a99d9ea378',
      width: 728,
      height: 90,
    },
  },
} as const;

export type AdsterraBannerId = keyof typeof ADSTERRA.banners;

export function bannerSrc(key: string) {
  return `https://www.highrevenueformat.com/${key}/invoke.js`;
}
