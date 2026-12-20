/**
 * WhatsApp/Facebook share cards. Kept self-contained (no src/ imports) so
 * this function cannot crash at boot the way the Node share preview did.
 *
 * Browsers always receive the real SPA. The image+headline card is never
 * shown as a page — crawlers only need Open Graph tags in <head>.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const SITE = {
  name: 'GenZ TV News',
  url: 'https://www.genztvnews.co.ke',
  description:
    'Independent GenZ journalism from Kenya and East Africa. Breaking news, tech & AI, politics, business, entertainment, and sports for the next generation.',
  locale: 'en_KE',
  language: 'en-KE',
  twitterHandle: '@GenZTVNews',
  defaultOgImage: 'https://www.genztvnews.co.ke/og-default.png',
  ogImageWidth: 1200,
  ogImageHeight: 630,
};

type ShareArticle = {
  title: string;
  subtitle?: string | null;
  slug: string;
  content?: string | null;
  image_url?: string | null;
  video_url?: string | null;
  published_at?: string | null;
  category?: string | null;
};

type NodeReq = {
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, unknown>;
};

type NodeRes = {
  statusCode: number;
  headersSent?: boolean;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
};

function env(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return '';
}

function header(req: NodeReq, name: string): string {
  const raw = req.headers[name] ?? req.headers[name.toLowerCase()];
  return String(Array.isArray(raw) ? raw[0] : raw || '').trim();
}

function query(req: NodeReq, key: string): string {
  const raw = req.query?.[key];
  return String(Array.isArray(raw) ? raw[0] : raw || '').trim();
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clip(text: string, max = 160): string {
  const clean = String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

function decodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function originFrom(req: NodeReq): string {
  const fromEnv = env('APP_URL', 'PUBLIC_ORIGIN').replace(/\/+$/, '');
  if (fromEnv) return fromEnv;
  const host = header(req, 'x-forwarded-host') || header(req, 'host');
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    const proto = (header(req, 'x-forwarded-proto') || 'https').split(',')[0].trim();
    return `${proto}://${host.split(',')[0].trim()}`.replace(/\/+$/, '');
  }
  return SITE.url;
}

function slugFromReq(req: NodeReq): string {
  const fromQuery = query(req, 'slug') || query(req, 'path');
  if (fromQuery && !fromQuery.includes(':path')) {
    const decoded = decodePath(fromQuery);
    return decoded.startsWith('/') ? decoded : `/article/${decoded}`;
  }
  const pathOnly = decodePath(String(req.url || '').split('?')[0]);
  if (/^\/article\//i.test(pathOnly)) return pathOnly;
  const match = String(req.url || '').match(/[?&]slug=([^&]+)/i);
  if (match?.[1]) {
    const decoded = decodePath(match[1]);
    if (decoded.includes(':path')) return '';
    return decoded.startsWith('/') ? decoded : `/article/${decoded}`;
  }
  return '';
}

function slugCandidates(pathname: string): string[] {
  const raw = String(pathname || '').trim().replace(/\/+$/, '');
  if (!raw) return [];
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`;
  const tail = withSlash.replace(/^\/article\/*/i, '').replace(/^\/+/, '');
  return [...new Set([raw, withSlash, tail ? `/article/${tail}` : '', tail ? `/${tail}` : ''])].filter(
    (s) => s && s !== '/'
  );
}

function titleFromSlug(pathname: string): string {
  const tail = String(pathname || '')
    .replace(/^\/article\/*/i, '')
    .replace(/\/+$/, '')
    .replace(/-[0-9a-z]{4,}$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!tail) return SITE.name;
  return tail.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function firstContentImage(content?: string | null): string {
  const text = String(content || '');
  const markdown = text.match(/!\[[^\]]*\]\(\s*(<?)(https?:[^)\s>]+)\1?\s*\)/i);
  if (markdown?.[2]) return markdown[2].trim();
  const html = text.match(/<img[^>]+src=["'](https?:[^"']+)["']/i);
  if (html?.[1]) return html[1].trim();
  return '';
}

function isUsableImage(url?: string | null): boolean {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return false;
  if (/photo-1504711434969|images\.unsplash\.com\/photo-150471|og-default\.png/i.test(raw)) {
    return false;
  }
  if (/\.(mp4|webm|mov|m4v|avi|mkv|ogv|ogg|3gp|heic|heif|svg)(\?|$)/i.test(raw)) {
    return false;
  }
  return /^(https?:)?\/\//i.test(raw) || raw.startsWith('/');
}

function defaultLogo(origin: string): string {
  return `${origin.replace(/\/+$/, '')}/og-default.png`;
}

function videoPosterUrl(origin: string, slug: string): string {
  const pathName = slug.startsWith('/') ? slug : `/article/${slug}`;
  return `${origin.replace(/\/+$/, '')}/api/og-image?slug=${encodeURIComponent(pathName)}`;
}

function absoluteImage(origin: string, article: ShareArticle): string {
  const candidates = [article.image_url, firstContentImage(article.content)];
  for (const candidate of candidates) {
    if (!isUsableImage(candidate)) continue;
    let raw = String(candidate).trim();
    if (raw.startsWith('//')) raw = `https:${raw}`;
    if (raw.startsWith('/')) return `${origin.replace(/\/+$/, '')}${raw}`;
    if (/^http:\/\//i.test(raw)) raw = raw.replace(/^http:\/\//i, 'https://');
    try {
      const parsed = new URL(raw);
      parsed.protocol = 'https:';
      return parsed.toString();
    } catch {
      continue;
    }
  }
  if (String(article.video_url || '').trim()) {
    return videoPosterUrl(origin, article.slug);
  }
  return defaultLogo(origin);
}

function isFixedOgSize(url: string): boolean {
  return /og-default\.png/i.test(url);
}

function setMeta(
  html: string,
  attr: 'property' | 'name',
  key: string,
  content: string
): string {
  const re = new RegExp(`<meta\\s[^>]*${attr}=["']${key}["'][^>]*>`, 'is');
  const tag = `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`;
  if (re.test(html)) return html.replace(re, tag);
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

function removeMeta(html: string, attr: 'property' | 'name', key: string): string {
  const re = new RegExp(`\\s*<meta\\s[^>]*${attr}=["']${key}["'][^>]*>`, 'gis');
  return html.replace(re, '');
}

function applyOgImageSize(html: string, image: string): string {
  if (isFixedOgSize(image)) {
    let next = setMeta(html, 'property', 'og:image:width', String(SITE.ogImageWidth));
    return setMeta(next, 'property', 'og:image:height', String(SITE.ogImageHeight));
  }
  return removeMeta(removeMeta(html, 'property', 'og:image:width'), 'property', 'og:image:height');
}

function setLinkRel(html: string, rel: string, href: string): string {
  const re = new RegExp(`<link\\s[^>]*rel=["']${rel}["'][^>]*>`, 'i');
  const tag = `<link rel="${rel}" href="${escapeHtml(href)}" />`;
  if (re.test(html)) return html.replace(re, tag);
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

function injectSpa(
  html: string,
  article: ShareArticle,
  origin: string
): string {
  const pathName = article.slug?.startsWith('/')
    ? article.slug
    : `/${article.slug || ''}`;
  const url = `${origin}${pathName}`;
  const title = String(article.title || '').trim() || SITE.name;
  const description = clip(article.subtitle || article.content || SITE.description);
  const image = absoluteImage(origin, article);
  const pageTitle = title.toLowerCase().includes(SITE.name.toLowerCase())
    ? title
    : `${title} | ${SITE.name}`;
  let next = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(pageTitle)}</title>`
  );
  next = setLinkRel(next, 'canonical', url);
  next = setMeta(
    next,
    'name',
    'robots',
    'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );
  next = setMeta(next, 'name', 'description', description);
  next = setMeta(next, 'property', 'og:type', 'article');
  next = setMeta(next, 'property', 'og:title', title);
  next = setMeta(next, 'property', 'og:description', description);
  next = setMeta(next, 'property', 'og:url', url);
  next = setMeta(next, 'property', 'og:image', image);
  next = setMeta(next, 'property', 'og:image:secure_url', image);
  next = applyOgImageSize(next, image);
  next = setMeta(next, 'name', 'twitter:title', title);
  next = setMeta(next, 'name', 'twitter:description', description);
  next = setMeta(next, 'name', 'twitter:image', image);
  return next;
}

function spaFromDisk(): string | null {
  const files = [
    join(process.cwd(), 'dist', 'index.html'),
    join(process.cwd(), '.vercel', 'output', 'static', 'index.html'),
    join('/var/task', 'dist', 'index.html'),
    join('/var/task', 'index.html'),
  ];
  for (const file of files) {
    try {
      if (!existsSync(file)) continue;
      const html = readFileSync(file, 'utf8');
      if (html.includes('<div id="root">') && !html.includes('/src/main')) return html;
    } catch {
      /* try the next path */
    }
  }
  return null;
}

function isSpaDocument(html: string): boolean {
  return html.includes('<div id="root">') && !html.includes('/src/main');
}

async function fetchSpa(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'text/html' },
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const html = await res.text();
    return isSpaDocument(html) ? html : null;
  } catch {
    return null;
  }
}

async function spaHtml(origin: string): Promise<string | null> {
  const fromDisk = spaFromDisk();
  if (fromDisk) return fromDisk;
  const base = origin.replace(/\/+$/, '');
  return (await fetchSpa(`${base}/index.html`)) || (await fetchSpa(`${base}/`));
}

async function fetchArticle(pathname: string): Promise<ShareArticle | null> {
  const supabaseUrl = env('SUPABASE_URL', 'VITE_SUPABASE_URL').replace(/\/+$/, '');
  const key = env(
    'SUPABASE_SECRET_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY'
  );
  if (!supabaseUrl || !key) return null;

  for (const candidate of slugCandidates(pathname)) {
    const url = `${supabaseUrl}/rest/v1/articles?or=(slug.eq.${encodeURIComponent(
      candidate
    )},slug.ilike.${encodeURIComponent(candidate)})&select=title,subtitle,slug,image_url,video_url,content,published_at,category&limit=1`;
    const res = await fetch(url, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) continue;
    const rows = (await res.json().catch(() => [])) as ShareArticle[];
    if (Array.isArray(rows) && rows[0]?.title) return rows[0];
  }
  return null;
}

function shareHtml(article: ShareArticle, origin: string): string {
  const pathName = article.slug?.startsWith('/')
    ? article.slug
    : `/${article.slug || ''}`;
  const url = `${origin}${pathName}`;
  const title = String(article.title || '').trim() || SITE.name;
  const description = clip(article.subtitle || article.content || SITE.description);
  const image = absoluteImage(origin, article);
  const imageType = /\.png(\?|$)/i.test(image) ? 'image/png' : 'image/jpeg';
  const pageTitle = title.toLowerCase().includes(SITE.name.toLowerCase())
    ? title
    : `${title} | ${SITE.name}`;

  return `<!doctype html>
<html lang="${SITE.language}" prefix="og: https://ogp.me/ns#">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(pageTitle)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(url)}" />
    <link rel="image_src" href="${escapeHtml(image)}" />
    <meta property="og:site_name" content="${escapeHtml(SITE.name)}" />
    <meta property="og:locale" content="${SITE.locale}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(url)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(image)}" />
    <meta property="og:image:type" content="${imageType}" />
    ${
      isFixedOgSize(image)
        ? `<meta property="og:image:width" content="${SITE.ogImageWidth}" />
    <meta property="og:image:height" content="${SITE.ogImageHeight}" />`
        : ''
    }
    <meta property="og:image:alt" content="${escapeHtml(title)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE.name,
      alternateName: ['GenZ TV', 'genztvnews.co.ke'],
      url: `${origin}/`,
    }).replace(/</g, '\\u003c')}</script>
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: title,
      description,
      image: [image],
      url,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      datePublished: article.published_at || undefined,
      articleSection: article.category || undefined,
      publisher: {
        '@type': 'NewsMediaOrganization',
        name: SITE.name,
        logo: {
          '@type': 'ImageObject',
          url: `${origin}/og-default.png`,
        },
      },
    }).replace(/</g, '\\u003c')}</script>
  </head>
  <body>
    <div id="root"></div>
    <p><a href="${escapeHtml(url)}">${escapeHtml(title)}</a></p>
    <script>
      (function () {
        var ua = navigator.userAgent || '';
        if (!/Mozilla|AppleWebKit|Chrome|Safari|Firefox/i.test(ua)) return;
        fetch('/index.html', { credentials: 'same-origin' })
          .then(function (r) { return r.text(); })
          .then(function (html) {
            if (html.indexOf('id="root"') === -1) return;
            document.open();
            document.write(html);
            document.close();
          })
          .catch(function () {});
      })();
    </script>
  </body>
</html>`;
}

function goneHtml(origin: string): string {
  return `<!doctype html>
<html lang="${SITE.language}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Story not found | ${escapeHtml(SITE.name)}</title>
    <meta name="robots" content="noindex, nofollow" />
    <link rel="canonical" href="${escapeHtml(origin)}/" />
  </head>
  <body>
    <p>This story is no longer available.</p>
    <p><a href="${escapeHtml(origin)}/">Back to ${escapeHtml(SITE.name)}</a></p>
  </body>
</html>`;
}

export default async function handler(req: NodeReq, res: NodeRes) {
  const origin = originFrom(req);
  const slug = slugFromReq(req) || '/';
  try {
    const article = await fetchArticle(slug);
    if (!article) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=600');
      res.end(goneHtml(origin));
      return;
    }
    const spa = await spaHtml(origin);
    const html = spa ? injectSpa(spa, article, origin) : shareHtml(article, origin);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Vary', 'User-Agent');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    res.end(html);
  } catch (err) {
    console.error('Share preview failed:', err);
    if (res.headersSent) return;
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.end(goneHtml(origin));
  }
}
