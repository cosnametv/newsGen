/** Canonical brand + SEO defaults for GenZ TV News */

/** Shared dark shell for sticky nav + footer (matte near-black → charcoal). */
export const SHELL_DARK_BG =
  'bg-gradient-to-r from-[#0f1115] via-[#161a20] to-[#1c2128]';

export const SITE = {
  name: 'GenZ TV News',
  shortName: 'GenZ TV',
  legalName: 'GenZ TV News',
  tagline: "East Africa's premier youth digital news network",
  description:
    'Independent GenZ journalism from Kenya and East Africa. Breaking news, tech & AI, politics, business, entertainment, and sports for the next generation.',
  keywords: [
    'GenZ TV News',
    'Kenya news',
    'East Africa news',
    'youth news',
    'GenZ journalism',
    'Nairobi news',
    'tech news Kenya',
    'politics Kenya',
    'Silicon Savannah',
  ],
  locale: 'en_KE',
  language: 'en',
  twitterHandle: '@GenZTVNews',
  themeColor: '#dc2626',
  defaultOgImage:
    'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&q=80&w=1200',
  copyrightYear: 2026,
  contact: {
    email: 'hello@genztv.news',
    adsEmail: 'ads@genztv.news',
    supportEmail: 'support@genztv.news',
    whatsappChannel: 'https://whatsapp.com/channel/0029Vb64nfN0QeambIYt5Y3W',
    location: 'Nairobi, Kenya',
    country: 'Kenya',
  },
} as const;

export function absoluteUrl(path = '/'): string {
  if (typeof window === 'undefined') return path;
  try {
    return new URL(path, window.location.origin).toString();
  } catch {
    return path;
  }
}

export function buildPageTitle(pageTitle?: string | null): string {
  const clean = pageTitle?.trim();
  if (!clean) return `${SITE.name} | ${SITE.tagline}`;
  if (clean.toLowerCase().includes(SITE.name.toLowerCase())) return clean;
  return `${clean} | ${SITE.name}`;
}
