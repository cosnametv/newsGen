/** Adsterra units used on the public site (never in studio). */

export const ADSTERRA = {
  native: {
    src: 'https://pl31518204.profitableratecpmnetwork.com/7cd908ac157785c96d48a8c5f975e0b3/invoke.js',
    containerId: 'container-7cd908ac157785c96d48a8c5f975e0b3',
  },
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
