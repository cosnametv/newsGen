import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from '@supabase/supabase-js';
import { SITE, buildPageTitle } from '../config/site';
import { slugLookupCandidates } from '../utils/routeMatch';
import { isFallbackShareImage, resolveShareImage, shareImageMime } from '../utils/shareImage';
import { isValidSupabaseKey, isValidSupabaseUrl } from '../utils/supabaseUrl';

const SOCIAL_BOT =
  /whatsapp|whatsappbot|facebookexternalhit|facebot|twitterbot|slackbot|telegrambot|linkedinbot|discordbot|pinterest|embedly|iframely|redditbot|skypeuripreview|vkshare/i;

type ShareArticle = {
  title: string;
  subtitle?: string | null;
  slug: string;
  content?: string | null;
  image_url?: string | null;
  video_url?: string | null;
  published_at?: string | null;
  category?: string | null;
  author?: { name?: string } | string | null;
};

type ShareReq = IncomingMessage & {
  query?: Record<string, unknown>;
};

let spaHtmlCache: { html: string; at: number } | null = null;

export function looksLikeBrowser(userAgent?: string | string[] | null): boolean {
  const ua = Array.isArray(userAgent) ? userAgent[0] : userAgent || '';
  return /Mozilla\/|AppleWebKit\/|Chrome\/|Safari\/|Firefox\//i.test(ua);
}

export function isShareCrawler(userAgent?: string | string[] | null): boolean {
  const ua = Array.isArray(userAgent) ? userAgent[0] : userAgent || '';
  if (looksLikeBrowser(ua)) return false;
  return SOCIAL_BOT.test(ua) || /googlebot|bingbot|applebot|w3c_validator/i.test(ua);
}

function envValue(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return '';
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function headerValue(req: IncomingMessage, name: string): string {
  const raw = req.headers[name] ?? req.headers[name.toLowerCase()];
  return String(Array.isArray(raw) ? raw[0] : raw || '').trim();
}

function queryValue(query: ShareReq['query'], key: string): string {
  const raw = query?.[key];
  return String(Array.isArray(raw) ? raw[0] : raw || '').trim();
}

function decodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function requestOrigin(req: IncomingMessage): string {
  const fromEnv = envValue('APP_URL', 'PUBLIC_ORIGIN').replace(/\/+$/, '');
  if (fromEnv) return fromEnv;
  const host = headerValue(req, 'x-forwarded-host') || headerValue(req, 'host');
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    const proto = (headerValue(req, 'x-forwarded-proto') || 'https')
      .split(',')[0]
      .trim();
    return `${proto}://${host.split(',')[0].trim()}`.replace(/\/+$/, '');
  }
  return SITE.url;
}

function imageMime(url: string): string {
  return shareImageMime(url);
}

function articlePath(slug: string): string {
  const clean = String(slug || '').trim();
  if (!clean) return '/';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

function clip(text: string, max = 160): string {
  const clean = String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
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

function authorName(author: ShareArticle['author']): string {
  if (author && typeof author === 'object' && author.name) return String(author.name);
  if (typeof author === 'string' && author.trim()) return author.trim();
  return SITE.name;
}

function slugFromRequest(req: ShareReq): string {
  const fromQuery = queryValue(req.query, 'slug') || queryValue(req.query, 'path');
  if (fromQuery && !fromQuery.includes(':path')) {
    const decoded = decodePath(fromQuery);
    return decoded.startsWith('/') ? decoded : `/article/${decoded}`;
  }
  const url = decodePath(String(req.url || '').split('?')[0]);
  if (/^\/article\//i.test(url)) return url;
  const match = String(req.url || '').match(/[?&]slug=([^&]+)/i);
  if (match?.[1]) {
    const decoded = decodePath(match[1]);
    if (decoded.includes(':path')) return '';
    return decoded.startsWith('/') ? decoded : `/article/${decoded}`;
  }
  return '';
}

function shareDb() {
  const url = envValue('SUPABASE_URL', 'VITE_SUPABASE_URL');
  const key = envValue(
    'SUPABASE_SECRET_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY'
  );
  if (!isValidSupabaseUrl(url) || !isValidSupabaseKey(key)) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function fetchShareArticle(
  pathname: string
): Promise<ShareArticle | null> {
  const db = shareDb();
  if (!db) return null;
  try {
    for (const candidate of slugLookupCandidates(pathname, 200)) {
      const { data, error } = await db
        .from('articles')
        .select(
          'title, subtitle, slug, image_url, video_url, published_at, category, author, content'
        )
        .ilike('slug', candidate)
        .maybeSingle();
      if (error) throw error;
      if (data?.title) return data as ShareArticle;
    }
  } catch (err) {
    console.error('Share article lookup failed:', err);
  }
  return null;
}

function shareFields(article: ShareArticle, origin: string) {
  const pathName = articlePath(article.slug);
  const url = `${origin}${pathName}`;
  const title = String(article.title || '').trim() || SITE.name;
  const description = clip(article.subtitle || article.content || SITE.description);
  const image = resolveShareImage(origin, article.image_url, article.content, {
    videoUrl: article.video_url,
    slug: article.slug,
  });
  return {
    url,
    title,
    pageTitle: buildPageTitle(title),
    description,
    image,
    imageType: imageMime(image),
    published: article.published_at
      ? new Date(article.published_at).toISOString()
      : '',
    author: authorName(article.author),
    section: article.category || '',
  };
}

function setMeta(
  html: string,
  attr: 'property' | 'name' | 'itemprop',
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
  if (isFallbackShareImage(image)) {
    let next = setMeta(html, 'property', 'og:image:width', String(SITE.ogImageWidth));
    return setMeta(next, 'property', 'og:image:height', String(SITE.ogImageHeight));
  }
  return removeMeta(removeMeta(html, 'property', 'og:image:width'), 'property', 'og:image:height');
}

function injectShareTags(html: string, article: ShareArticle, origin: string) {
  const share = shareFields(article, origin);
  let next = html.replace(
    /<html\b[^>]*>/i,
    `<html lang="${escapeHtml(SITE.language)}" prefix="og: https://ogp.me/ns# article: https://ogp.me/ns/article#">`
  );
  next = next.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(share.pageTitle)}</title>`
  );
  next = next.replace(
    /<link\s[^>]*rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escapeHtml(share.url)}" />`
  );
  next = setMeta(next, 'name', 'description', share.description);
  next = setMeta(next, 'property', 'og:site_name', SITE.name);
  next = setMeta(next, 'property', 'og:type', 'article');
  next = setMeta(next, 'property', 'og:title', share.title);
  next = setMeta(next, 'property', 'og:description', share.description);
  next = setMeta(next, 'property', 'og:url', share.url);
  next = setMeta(next, 'property', 'og:image', share.image);
  next = setMeta(next, 'property', 'og:image:url', share.image);
  next = setMeta(next, 'property', 'og:image:secure_url', share.image);
  next = setMeta(next, 'property', 'og:image:alt', share.title);
  next = setMeta(next, 'property', 'og:image:type', share.imageType);
  next = applyOgImageSize(next, share.image);
  next = setMeta(next, 'name', 'twitter:card', 'summary_large_image');
  next = setMeta(next, 'name', 'twitter:title', share.title);
  next = setMeta(next, 'name', 'twitter:description', share.description);
  next = setMeta(next, 'name', 'twitter:image', share.image);
  next = setMeta(next, 'itemprop', 'image', share.image);
  if (!/rel=["']image_src["']/i.test(next)) {
    next = next.replace(
      /<\/head>/i,
      `    <link rel="image_src" href="${escapeHtml(share.image)}" />\n  </head>`
    );
  } else {
    next = next.replace(
      /<link\s[^>]*rel=["']image_src["'][^>]*>/i,
      `<link rel="image_src" href="${escapeHtml(share.image)}" />`
    );
  }
  return next;
}

export function renderShareHtml(article: ShareArticle, origin: string): string {
  const share = shareFields(article, origin);
  return `<!doctype html>
<html lang="${escapeHtml(SITE.language)}" prefix="og: https://ogp.me/ns# article: https://ogp.me/ns/article#">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(share.pageTitle)}</title>
    <meta name="description" content="${escapeHtml(share.description)}" />
    <link rel="canonical" href="${escapeHtml(share.url)}" />
    <link rel="image_src" href="${escapeHtml(share.image)}" />
    <meta property="og:site_name" content="${escapeHtml(SITE.name)}" />
    <meta property="og:locale" content="${escapeHtml(SITE.locale)}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${escapeHtml(share.title)}" />
    <meta property="og:description" content="${escapeHtml(share.description)}" />
    <meta property="og:url" content="${escapeHtml(share.url)}" />
    <meta property="og:image" content="${escapeHtml(share.image)}" />
    <meta property="og:image:url" content="${escapeHtml(share.image)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(share.image)}" />
    <meta property="og:image:type" content="${escapeHtml(share.imageType)}" />
    <meta property="og:image:alt" content="${escapeHtml(share.title)}" />
    ${
      isFallbackShareImage(share.image)
        ? `<meta property="og:image:width" content="${SITE.ogImageWidth}" />
    <meta property="og:image:height" content="${SITE.ogImageHeight}" />`
        : ''
    }
    <meta property="article:published_time" content="${escapeHtml(share.published)}" />
    <meta property="article:author" content="${escapeHtml(share.author)}" />
    <meta property="article:section" content="${escapeHtml(share.section)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="${escapeHtml(SITE.twitterHandle)}" />
    <meta name="twitter:title" content="${escapeHtml(share.title)}" />
    <meta name="twitter:description" content="${escapeHtml(share.description)}" />
    <meta name="twitter:image" content="${escapeHtml(share.image)}" />
    <meta itemprop="image" content="${escapeHtml(share.image)}" />
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE.name,
      alternateName: [SITE.shortName, 'genztvnews.co.ke'],
      url: `${origin}/`,
    }).replace(/</g, '\\u003c')}</script>
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: share.title,
      description: share.description,
      image: [share.image],
      url: share.url,
      mainEntityOfPage: { '@type': 'WebPage', '@id': share.url },
      datePublished: share.published || undefined,
      articleSection: share.section || undefined,
      author: {
        '@type': 'Person',
        name: share.author || SITE.name,
      },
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
    <p><a href="${escapeHtml(share.url)}">${escapeHtml(share.title)}</a></p>
  </body>
</html>`;
}

function fallbackArticle(pathname: string): ShareArticle {
  return {
    title: titleFromSlug(pathname),
    subtitle: SITE.description,
    slug: pathname.startsWith('/') ? pathname : `/article/${pathname}`,
    image_url: '',
  };
}

async function loadSpaHtml(origin: string): Promise<string | null> {
  if (spaHtmlCache && Date.now() - spaHtmlCache.at < 60_000) return spaHtmlCache.html;
  try {
    const res = await fetch(`${origin}/`, {
      headers: { Accept: 'text/html' },
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (!html.includes('<div id="root">') || html.includes('/src/main')) return null;
    spaHtmlCache = { html, at: Date.now() };
    return html;
  } catch {
    return null;
  }
}

export async function handleSharePreview(req: ShareReq, res: ServerResponse) {
  const origin = requestOrigin(req);
  const slug = slugFromRequest(req);
  try {
    const article = slug ? await fetchShareArticle(slug) : null;
    if (!article) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120');
      res.end(`<!doctype html><html lang="${SITE.language}"><head>
<meta charset="UTF-8" /><title>Story not found</title>
<meta name="robots" content="noindex, nofollow" />
<link rel="canonical" href="${escapeHtml(origin)}/" />
</head><body><p>This story is no longer available.</p>
<p><a href="${escapeHtml(origin)}/">Back to ${escapeHtml(SITE.name)}</a></p></body></html>`);
      return;
    }
    const spa = await loadSpaHtml(origin);
    const html = spa
      ? injectShareTags(spa, article, origin)
      : renderShareHtml(article, origin);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Vary', 'User-Agent');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.end(html);
  } catch (err) {
    console.error('Share preview failed:', err);
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    res.end('Story not found');
  }
}
