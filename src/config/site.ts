/** Canonical brand + SEO defaults for GenZ TV News */

/** Shared dark shell for sticky nav + footer (matte near-black → charcoal). */
export const SHELL_DARK_BG =
  'bg-gradient-to-r from-[#0f1115] via-[#161a20] to-[#1c2128]';

export const SITE = {
  name: 'GenZ TV News',
  shortName: 'GenZ TV',
  legalName: 'GenZ TV News',
  url: 'https://www.genztvnews.co.ke',
  tagline: "East Africa's premier youth digital news network",
  description:
    'Independent GenZ journalism from Kenya and East Africa. Breaking news, tech & AI, politics, business, entertainment, and sports for the next generation.',
  keywords: [
    'GenZ TV News',
    'GenZ TV',
    'genztvnews',
    'Kenya news',
    'breaking news Kenya',
    'latest news Kenya',
    'Nairobi news',
    'East Africa news',
    'Kenya politics',
    'Kenya business news',
    'tech news Kenya',
    'AI news Kenya',
    'Kenya sports news',
    'entertainment Kenya',
    'youth news Kenya',
    'GenZ journalism',
    'Silicon Savannah',
  ],
  locale: 'en_KE',
  language: 'en-KE',
  twitterHandle: '@GenZTVNews',
  twitterUrl: 'https://x.com/GenZTVNews',
  themeColor: '#dc2626',
  defaultOgImage:
    'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&q=80&w=1200',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  copyrightYear: 2026,
  geo: {
    region: 'KE',
    placename: 'Nairobi',
    latitude: '-1.286389',
    longitude: '36.817223',
  },
  contact: {
    email: 'hello@genztv.news',
    adsEmail: 'ads@genztv.news',
    supportEmail: 'support@genztv.news',
    whatsappChannel: 'https://whatsapp.com/channel/0029Vb64nfN0QeambIYt5Y3W',
    location: 'Nairobi, Kenya',
    country: 'Kenya',
  },
} as const;

export function siteOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return window.location.origin.replace(/\/+$/, '');
    }
  }
  return SITE.url;
}

export function absoluteUrl(path = '/'): string {
  const origin = siteOrigin();
  if (/^https?:\/\//i.test(path)) return path;
  try {
    return new URL(path || '/', `${origin}/`).toString();
  } catch {
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `${origin}${clean}`;
  }
}

export function mergeKeywords(
  ...lists: Array<string | readonly string[] | string[] | null | undefined>
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    const items = Array.isArray(list) ? list : list ? [list] : [];
    for (const item of items) {
      const keyword = String(item || '').trim();
      if (!keyword) continue;
      const key = keyword.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(keyword);
    }
  }
  return out;
}

export function buildPageTitle(pageTitle?: string | null): string {
  const clean = pageTitle?.trim();
  if (!clean) return `${SITE.name} | ${SITE.tagline}`;
  if (clean.toLowerCase().includes(SITE.name.toLowerCase())) return clean;
  return `${clean} | ${SITE.name}`;
}
