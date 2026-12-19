import { SITE } from '../config/site';
import { categoryPath } from '../utils/categoryPath';

const FALLBACK_CATEGORIES = [
  'Politics',
  'Business',
  'Tech & AI',
  'Sports',
  'Global',
];

const PAGE_PATHS = [
  '/privacy',
  '/terms',
  '/editorial-guidelines',
  '/disclaimer',
  '/contact',
  '/about',
];

const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;

export type SitemapArticle = {
  title: string;
  slug: string;
  published_at: string;
  updated_at?: string | null;
  image_url?: string | null;
  is_breaking?: boolean | null;
  is_featured?: boolean | null;
};

export function escapeXml(value: string) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function articlePath(slug: string): string {
  const clean = String(slug || '').trim();
  if (!clean) return '/';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

/** Only published article URLs that still exist in the database. */
export function isLiveSitemapArticle(row: SitemapArticle): boolean {
  const title = String(row.title || '').trim();
  const slug = articlePath(row.slug);
  if (!title) return false;
  if (!/^\/article\/.+/i.test(slug)) return false;
  const published = new Date(row.published_at).getTime();
  return Number.isFinite(published);
}

export function liveSitemapArticles(rows: SitemapArticle[]): SitemapArticle[] {
  const seen = new Set<string>();
  const out: SitemapArticle[] = [];
  for (const row of rows) {
    if (!isLiveSitemapArticle(row)) continue;
    const loc = articlePath(row.slug).toLowerCase();
    if (seen.has(loc)) continue;
    seen.add(loc);
    out.push(row);
  }
  return out;
}

function isoDate(value?: string | null): string | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return null;
  return new Date(time).toISOString();
}

function imageLoc(origin: string, url?: string | null): string | null {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('//')) return `https:${raw}`;
  if (raw.startsWith('/')) return `${origin}${raw}`;
  return null;
}

function urlEntry(opts: {
  loc: string;
  lastmod?: string | null;
  changefreq?: string;
  priority?: string;
  imageUrl?: string | null;
  imageTitle?: string | null;
}) {
  const lastmod = opts.lastmod
    ? `\n    <lastmod>${escapeXml(opts.lastmod)}</lastmod>`
    : '';
  const changefreq = opts.changefreq
    ? `\n    <changefreq>${escapeXml(opts.changefreq)}</changefreq>`
    : '';
  const priority = opts.priority
    ? `\n    <priority>${escapeXml(opts.priority)}</priority>`
    : '';
  const image =
    opts.imageUrl && /^https?:\/\//i.test(opts.imageUrl)
      ? `\n    <image:image>\n      <image:loc>${escapeXml(opts.imageUrl)}</image:loc>${
          opts.imageTitle
            ? `\n      <image:title>${escapeXml(opts.imageTitle)}</image:title>`
            : ''
        }\n    </image:image>`
      : '';
  return `  <url>
    <loc>${escapeXml(opts.loc)}</loc>${lastmod}${changefreq}${priority}${image}
  </url>`;
}

export function robotsTxt(origin: string): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/
Disallow: /genz/admin

User-agent: Googlebot
Allow: /
Disallow: /admin
Disallow: /genz/admin

User-agent: Mediapartners-Google
Allow: /

Sitemap: ${origin}/sitemap.xml
Sitemap: ${origin}/sitemap-news.xml
`;
}

export function sitemapIndexXml(
  origin: string,
  latestArticleAt?: string | null
): string {
  const lastmod = isoDate(latestArticleAt) || new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-pages.xml`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-articles.xml`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-news.xml`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
  </sitemap>
</sitemapindex>`;
}

export function sitemapPagesXml(origin: string, categories: string[]): string {
  const cats = categories.length > 0 ? categories : FALLBACK_CATEGORIES;
  const urls = [
    urlEntry({
      loc: `${origin}/`,
      changefreq: 'hourly',
      priority: '1.0',
    }),
    ...cats.map((cat) =>
      urlEntry({
        loc: `${origin}${categoryPath(cat)}`,
        changefreq: 'hourly',
        priority: '0.8',
      })
    ),
    ...PAGE_PATHS.map((path) =>
      urlEntry({
        loc: `${origin}${path}`,
        changefreq: 'monthly',
        priority: path === '/about' || path === '/contact' ? '0.5' : '0.3',
      })
    ),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;
}

export function sitemapArticlesXml(origin: string, rows: SitemapArticle[]): string {
  const urls = liveSitemapArticles(rows).map((row) => {
    const lastmod = isoDate(row.updated_at || row.published_at);
    return urlEntry({
      loc: `${origin}${articlePath(row.slug)}`,
      lastmod,
      changefreq: row.is_breaking ? 'hourly' : 'daily',
      priority: row.is_breaking || row.is_featured ? '0.9' : '0.8',
      imageUrl: imageLoc(origin, row.image_url),
      imageTitle: row.title,
    });
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>`;
}

export function sitemapNewsXml(origin: string, rows: SitemapArticle[]): string {
  const cutoff = Date.now() - NEWS_WINDOW_MS;
  const recent = liveSitemapArticles(rows)
    .filter((row) => {
      const published = new Date(row.published_at).getTime();
      return Number.isFinite(published) && published >= cutoff;
    })
    .slice(0, 1000);

  const urls = recent.map((row) => {
    const published = isoDate(row.published_at) || new Date().toISOString();
    return `  <url>
    <loc>${escapeXml(`${origin}${articlePath(row.slug)}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(SITE.name)}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(published)}</news:publication_date>
      <news:title>${escapeXml(row.title)}</news:title>
    </news:news>
  </url>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls.join('\n')}
</urlset>`;
}

export function buildSitemapFiles(
  origin: string,
  rows: SitemapArticle[] = [],
  categories: string[] = []
): Record<string, string> {
  const live = liveSitemapArticles(rows);
  const latest = live[0]?.updated_at || live[0]?.published_at || null;
  return {
    'sitemap.xml': sitemapIndexXml(origin, latest),
    'sitemap-pages.xml': sitemapPagesXml(origin, categories),
    'sitemap-articles.xml': sitemapArticlesXml(origin, live),
    'sitemap-news.xml': sitemapNewsXml(origin, live),
  };
}
