import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import { SITE, buildPageTitle } from '../config/site';
import { slugLookupCandidates } from '../utils/routeMatch';
import { getSupabaseAdmin } from './supabase';
import { queryValue, type VercelLikeReq } from './newsCore';

const SOCIAL_BOT =
  /whatsapp|whatsappbot|facebookexternalhit|facebot|twitterbot|slackbot|telegrambot|linkedinbot|discordbot|pinterest|embedly|iframely|redditbot|skypeuripreview|vkshare|preview/i;

let spaHtmlCache: { html: string; at: number } | null = null;

type ShareArticle = {
  title: string;
  subtitle: string;
  slug: string;
  content?: string | null;
  image_url?: string | null;
  video_url?: string | null;
  published_at?: string | null;
  category?: string | null;
  author?: { name?: string } | null;
};

export function isShareCrawler(userAgent?: string | string[] | null): boolean {
  const ua = Array.isArray(userAgent) ? userAgent[0] : userAgent || '';
  return SOCIAL_BOT.test(ua) || /googlebot|bingbot|applebot|w3c_validator/i.test(ua);
}

function isSocialShareBot(userAgent?: string | string[] | null): boolean {
  const ua = Array.isArray(userAgent) ? userAgent[0] : userAgent || '';
  return SOCIAL_BOT.test(ua);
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

function requestOrigin(req: IncomingMessage): string {
  const fromEnv = (process.env.APP_URL || process.env.PUBLIC_ORIGIN || '')
    .trim()
    .replace(/\/+$/, '');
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

function absoluteMedia(origin: string, url?: string | null): string {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return SITE.defaultOgImage;
  if (/^https:\/\//i.test(raw)) return raw;
  if (/^http:\/\//i.test(raw)) return raw.replace(/^http:\/\//i, 'https://');
  if (raw.startsWith('//')) return `https:${raw}`;
  if (raw.startsWith('/')) return `${origin}${raw}`;
  return SITE.defaultOgImage;
}

function imageMime(url: string): string {
  if (/\.png(\?|$)/i.test(url)) return 'image/png';
  if (/\.webp(\?|$)/i.test(url)) return 'image/webp';
  if (/\.gif(\?|$)/i.test(url)) return 'image/gif';
  return 'image/jpeg';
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

function decodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isBuiltSpa(html: string): boolean {
  return html.includes('<div id="root">') && !html.includes('/src/main');
}

export async function fetchShareArticle(
  pathname: string
): Promise<ShareArticle | null> {
  const db = getSupabaseAdmin();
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
  return null;
}

function shareFields(article: ShareArticle, origin: string) {
  const pathName = articlePath(article.slug);
  const url = `${origin}${pathName}`;
  const title = article.title.trim();
  const pageTitle = buildPageTitle(title);
  const description = clip(
    article.subtitle || article.content || SITE.description
  );
  const image = absoluteMedia(origin, article.image_url);
  return {
    url,
    title,
    pageTitle,
    description,
    image,
    imageType: imageMime(image),
    published: article.published_at
      ? new Date(article.published_at).toISOString()
      : '',
    author: article.author?.name || SITE.name,
    section: article.category || '',
  };
}

function setMeta(
  html: string,
  attr: 'property' | 'name' | 'itemprop',
  key: string,
  content: string
): string {
  const re = new RegExp(
    `<meta\\s[^>]*${attr}=["']${key}["'][^>]*>`,
    'is'
  );
  const tag = `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`;
  if (re.test(html)) return html.replace(re, tag);
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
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
  next = setMeta(next, 'name', 'author', share.author);
  next = setMeta(next, 'property', 'og:site_name', SITE.name);
  next = setMeta(next, 'property', 'og:locale', SITE.locale);
  next = setMeta(next, 'property', 'og:type', 'article');
  next = setMeta(next, 'property', 'og:title', share.title);
  next = setMeta(next, 'property', 'og:description', share.description);
  next = setMeta(next, 'property', 'og:url', share.url);
  next = setMeta(next, 'property', 'og:image', share.image);
  next = setMeta(next, 'property', 'og:image:url', share.image);
  next = setMeta(next, 'property', 'og:image:secure_url', share.image);
  next = setMeta(next, 'property', 'og:image:alt', share.title);
  next = setMeta(next, 'property', 'og:image:type', share.imageType);
  next = setMeta(next, 'property', 'og:image:width', String(SITE.ogImageWidth));
  next = setMeta(next, 'property', 'og:image:height', String(SITE.ogImageHeight));
  next = setMeta(next, 'property', 'article:published_time', share.published);
  next = setMeta(next, 'property', 'article:author', share.author);
  next = setMeta(next, 'property', 'article:section', share.section);
  next = setMeta(next, 'name', 'twitter:card', 'summary_large_image');
  next = setMeta(next, 'name', 'twitter:site', SITE.twitterHandle);
  next = setMeta(next, 'name', 'twitter:title', share.title);
  next = setMeta(next, 'name', 'twitter:description', share.description);
  next = setMeta(next, 'name', 'twitter:image', share.image);
  next = setMeta(next, 'name', 'twitter:image:alt', share.title);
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
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: share.title,
    description: share.description,
    image: [share.image],
    datePublished: share.published || undefined,
    author: { '@type': 'Person', name: share.author },
    publisher: { '@type': 'NewsMediaOrganization', name: SITE.name, url: origin },
    mainEntityOfPage: share.url,
  });
  if (/id="seo-jsonld-article"/.test(next)) {
    next = next.replace(
      /<script id="seo-jsonld-article"[\s\S]*?<\/script>/i,
      `<script id="seo-jsonld-article" type="application/ld+json">${jsonLd}</script>`
    );
  } else {
    next = next.replace(
      /<\/head>/i,
      `    <script id="seo-jsonld-article" type="application/ld+json">${jsonLd}</script>\n  </head>`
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
    <meta property="og:image:width" content="${SITE.ogImageWidth}" />
    <meta property="og:image:height" content="${SITE.ogImageHeight}" />
    <meta property="article:published_time" content="${escapeHtml(share.published)}" />
    <meta property="article:author" content="${escapeHtml(share.author)}" />
    <meta property="article:section" content="${escapeHtml(share.section)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="${escapeHtml(SITE.twitterHandle)}" />
    <meta name="twitter:title" content="${escapeHtml(share.title)}" />
    <meta name="twitter:description" content="${escapeHtml(share.description)}" />
    <meta name="twitter:image" content="${escapeHtml(share.image)}" />
    <meta name="twitter:image:alt" content="${escapeHtml(share.title)}" />
    <meta itemprop="image" content="${escapeHtml(share.image)}" />
  </head>
  <body>
    <article>
      <p><img src="${escapeHtml(share.image)}" alt="${escapeHtml(share.title)}" width="1200" height="630" /></p>
      <h1>${escapeHtml(share.title)}</h1>
      <p>${escapeHtml(share.description)}</p>
      <p><a href="${escapeHtml(share.url)}">Read on ${escapeHtml(SITE.name)}</a></p>
    </article>
  </body>
</html>`;
}

async function loadSpaHtml(origin: string): Promise<string | null> {
  if (spaHtmlCache && Date.now() - spaHtmlCache.at < 60_000) {
    return spaHtmlCache.html;
  }
  const files = [
    path.join(process.cwd(), 'dist', 'index.html'),
    path.join(process.cwd(), 'index.html'),
  ];
  for (const file of files) {
    try {
      const html = fs.readFileSync(file, 'utf8');
      if (isBuiltSpa(html)) {
        spaHtmlCache = { html, at: Date.now() };
        return html;
      }
    } catch {
      /* try next */
    }
  }
  try {
    const res = await fetch(`${origin}/`, {
      headers: { Accept: 'text/html' },
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (!isBuiltSpa(html)) return null;
    spaHtmlCache = { html, at: Date.now() };
    return html;
  } catch {
    return null;
  }
}

function slugFromRequest(req: VercelLikeReq): string {
  const fromQuery =
    queryValue(req.query, 'slug') || queryValue(req.query, 'path');
  if (fromQuery) {
    const decoded = decodePath(fromQuery);
    return decoded.startsWith('/') ? decoded : `/article/${decoded}`;
  }
  const url = decodePath(String(req.url || '').split('?')[0]);
  if (/^\/article\//i.test(url)) return url;
  return '';
}

export async function handleSharePreview(
  req: VercelLikeReq,
  res: ServerResponse
) {
  try {
    const slug = slugFromRequest(req);
    if (!slug) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Missing article path');
      return;
    }
    const article = await fetchShareArticle(slug);
    if (!article) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Article not found');
      return;
    }
    const origin = requestOrigin(req);
    const social = isSocialShareBot(req.headers['user-agent']);
    const spa = social ? null : await loadSpaHtml(origin);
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
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Preview unavailable');
  }
}
