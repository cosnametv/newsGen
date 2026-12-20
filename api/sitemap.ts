/**
 * Live sitemaps. Self-contained so this function cannot crash at boot
 * from a src/ import the way other Node routes did.
 */
import { createClient } from '@supabase/supabase-js';

type NodeReq = {
  url?: string;
  query?: Record<string, unknown>;
};

type NodeRes = {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
};

type SitemapArticle = {
  title: string;
  slug: string;
  published_at: string;
  updated_at?: string | null;
  image_url?: string | null;
  is_breaking?: boolean | null;
  is_featured?: boolean | null;
};

const SITE_NAME = 'GenZ TV News';
const FALLBACK_CATEGORIES = [
  'News',
  'Politics',
  'Tech & AI',
  'Sports',
  'Global',
  'Entertainment',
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

function env(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return '';
}

function query(req: NodeReq, key: string): string {
  const raw = req.query?.[key];
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim();
  const match = String(req.url || '').match(new RegExp(`[?&]${key}=([^&]+)`, 'i'));
  return match?.[1] ? decodeURIComponent(match[1]).trim() : '';
}

function origin(): string {
  return (env('APP_URL', 'PUBLIC_ORIGIN') || 'https://www.genztvnews.co.ke').replace(
    /\/+$/,
    ''
  );
}

function escapeXml(value: string) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function categoryPath(category: string): string {
  const slug = String(category || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return slug ? `/${slug}` : '/';
}

function articlePath(slug: string): string {
  const clean = String(slug || '').trim();
  if (!clean) return '/';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

function isoDate(value?: string | null): string | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return null;
  return new Date(time).toISOString();
}

function liveRows(rows: SitemapArticle[]): SitemapArticle[] {
  const seen = new Set<string>();
  const out: SitemapArticle[] = [];
  for (const row of rows) {
    const title = String(row.title || '').trim();
    const slug = articlePath(row.slug);
    const published = new Date(row.published_at).getTime();
    if (!title || !/^\/article\/.+/i.test(slug) || !Number.isFinite(published)) continue;
    const loc = slug.toLowerCase();
    if (seen.has(loc)) continue;
    seen.add(loc);
    out.push(row);
  }
  return out;
}

function urlEntry(opts: {
  loc: string;
  lastmod?: string | null;
  changefreq?: string;
  priority?: string;
}) {
  const lastmod = opts.lastmod ? `\n    <lastmod>${escapeXml(opts.lastmod)}</lastmod>` : '';
  const changefreq = opts.changefreq
    ? `\n    <changefreq>${escapeXml(opts.changefreq)}</changefreq>`
    : '';
  const priority = opts.priority ? `\n    <priority>${escapeXml(opts.priority)}</priority>` : '';
  return `  <url>\n    <loc>${escapeXml(opts.loc)}</loc>${lastmod}${changefreq}${priority}\n  </url>`;
}

function pagesXml(host: string, categories: string[]): string {
  const cats = categories.length > 0 ? categories : FALLBACK_CATEGORIES;
  const urls = [
    urlEntry({ loc: `${host}/`, changefreq: 'hourly', priority: '1.0' }),
    ...cats.map((cat) =>
      urlEntry({
        loc: `${host}${categoryPath(cat)}`,
        changefreq: 'hourly',
        priority: '0.8',
      })
    ),
    ...PAGE_PATHS.map((path) =>
      urlEntry({
        loc: `${host}${path}`,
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

function articlesXml(host: string, rows: SitemapArticle[]): string {
  const urls = liveRows(rows).map((row) => {
    const image = String(row.image_url || '').trim();
    const imageXml =
      /^https?:\/\//i.test(image)
        ? `\n    <image:image>\n      <image:loc>${escapeXml(image)}</image:loc>\n      <image:title>${escapeXml(row.title)}</image:title>\n    </image:image>`
        : '';
    return `  <url>
    <loc>${escapeXml(`${host}${articlePath(row.slug)}`)}</loc>
    <lastmod>${escapeXml(isoDate(row.updated_at || row.published_at) || '')}</lastmod>
    <changefreq>${row.is_breaking ? 'hourly' : 'daily'}</changefreq>
    <priority>${row.is_breaking || row.is_featured ? '0.9' : '0.8'}</priority>${imageXml}
  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>`;
}

function newsXml(host: string, rows: SitemapArticle[]): string {
  const cutoff = Date.now() - NEWS_WINDOW_MS;
  const urls = liveRows(rows)
    .filter((row) => {
      const published = new Date(row.published_at).getTime();
      return Number.isFinite(published) && published >= cutoff;
    })
    .slice(0, 1000)
    .map((row) => {
      const published = isoDate(row.published_at) || new Date().toISOString();
      return `  <url>
    <loc>${escapeXml(`${host}${articlePath(row.slug)}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(SITE_NAME)}</news:name>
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

function indexXml(host: string, latest: string | null): string {
  const lastmod = isoDate(latest) || new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${escapeXml(`${host}/sitemap-pages.xml`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${host}/sitemap-articles.xml`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${host}/sitemap-news.xml`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
  </sitemap>
</sitemapindex>`;
}

function sendXml(res: NodeRes, body: string) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600');
  res.end(body);
}

async function loadLive(): Promise<{ rows: SitemapArticle[]; categories: string[] }> {
  const url = env('SUPABASE_URL', 'VITE_SUPABASE_URL').replace(/\/+$/, '');
  const key = env(
    'SUPABASE_SECRET_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY'
  );
  if (!url || !key) return { rows: [], categories: [] };

  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [articles, settings] = await Promise.all([
    db
      .from('articles')
      .select('title, slug, published_at, updated_at, image_url, is_breaking, is_featured')
      .order('published_at', { ascending: false }),
    db.from('site_settings').select('categories').eq('id', 'default').maybeSingle(),
  ]);
  const rawCategories = settings.data?.categories;
  const categories = Array.isArray(rawCategories)
    ? rawCategories.map((item) => String(item || '').trim()).filter(Boolean)
    : [];
  return {
    rows: Array.isArray(articles.data) ? (articles.data as SitemapArticle[]) : [],
    categories,
  };
}

export default async function handler(req: NodeReq, res: NodeRes) {
  const kind = query(req, 'kind').toLowerCase() || 'index';
  const host = origin();
  try {
    const { rows, categories } = await loadLive();
    if (kind === 'pages') {
      sendXml(res, pagesXml(host, categories));
      return;
    }
    if (kind === 'articles') {
      sendXml(res, articlesXml(host, rows));
      return;
    }
    if (kind === 'news') {
      sendXml(res, newsXml(host, rows));
      return;
    }
    const latest = rows[0]?.updated_at || rows[0]?.published_at || null;
    sendXml(res, indexXml(host, latest));
  } catch (err) {
    console.error('Live sitemap failed:', err);
    if (kind === 'articles') {
      sendXml(res, articlesXml(host, []));
      return;
    }
    if (kind === 'news') {
      sendXml(res, newsXml(host, []));
      return;
    }
    if (kind === 'pages') {
      sendXml(res, pagesXml(host, []));
      return;
    }
    sendXml(res, indexXml(host, null));
  }
}
