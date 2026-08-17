import type { IncomingMessage, ServerResponse } from 'http';
import { SITE, buildPageTitle } from '../config/site';
import { slugLookupCandidates } from '../utils/routeMatch';
import { getSupabaseAdmin } from './supabase';
import { queryValue, type VercelLikeReq } from './newsCore';

const SHARE_BOT =
  /whatsapp|whatsappbot|facebookexternalhit|facebot|twitterbot|slackbot|telegrambot|linkedinbot|discordbot|pinterest|googlebot|bingbot|applebot|embedly|iframely|redditbot|skypeuripreview|vkshare|w3c_validator|preview/i;

type ShareArticle = {
  title: string;
  subtitle: string;
  slug: string;
  image_url?: string | null;
  video_url?: string | null;
  published_at?: string | null;
  category?: string | null;
  author?: { name?: string } | null;
};

export function isShareCrawler(userAgent?: string | string[] | null): boolean {
  const ua = Array.isArray(userAgent) ? userAgent[0] : userAgent || '';
  return SHARE_BOT.test(ua);
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function headerValue(
  req: IncomingMessage,
  name: string
): string {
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
    const proto = (
      headerValue(req, 'x-forwarded-proto') || 'https'
    )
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

function articlePath(slug: string): string {
  const clean = String(slug || '').trim();
  if (!clean) return '/';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

function clip(text: string, max = 180): string {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

export async function fetchShareArticle(
  pathname: string
): Promise<ShareArticle | null> {
  const db = getSupabaseAdmin();
  for (const candidate of slugLookupCandidates(pathname, 200)) {
    const { data, error } = await db
      .from('articles')
      .select('title, subtitle, slug, image_url, video_url, published_at, category, author')
      .ilike('slug', candidate)
      .maybeSingle();
    if (error) throw error;
    if (data?.title) return data as ShareArticle;
  }
  return null;
}

export function renderShareHtml(
  article: ShareArticle,
  origin: string
): string {
  const path = articlePath(article.slug);
  const url = `${origin}${path}`;
  const title = buildPageTitle(article.title);
  const description = clip(article.subtitle || SITE.description);
  const image = absoluteMedia(origin, article.image_url);
  const published = article.published_at
    ? new Date(article.published_at).toISOString()
    : '';
  const author = article.author?.name || SITE.name;

  return `<!doctype html>
<html lang="${escapeHtml(SITE.language)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(url)}" />
    <meta property="og:site_name" content="${escapeHtml(SITE.name)}" />
    <meta property="og:locale" content="${escapeHtml(SITE.locale)}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${escapeHtml(article.title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(url)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(image)}" />
    <meta property="og:image:alt" content="${escapeHtml(article.title)}" />
    <meta property="og:image:width" content="${SITE.ogImageWidth}" />
    <meta property="og:image:height" content="${SITE.ogImageHeight}" />
    <meta property="article:published_time" content="${escapeHtml(published)}" />
    <meta property="article:author" content="${escapeHtml(author)}" />
    <meta property="article:section" content="${escapeHtml(article.category || '')}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="${escapeHtml(SITE.twitterHandle)}" />
    <meta name="twitter:title" content="${escapeHtml(article.title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
    <meta name="twitter:image:alt" content="${escapeHtml(article.title)}" />
  </head>
  <body>
    <article>
      <h1>${escapeHtml(article.title)}</h1>
      <p>${escapeHtml(description)}</p>
      <p><a href="${escapeHtml(url)}">Read on ${escapeHtml(SITE.name)}</a></p>
    </article>
  </body>
</html>`;
}

function slugFromRequest(req: VercelLikeReq): string {
  const fromQuery =
    queryValue(req.query, 'slug') || queryValue(req.query, 'path');
  if (fromQuery) {
    return fromQuery.startsWith('/') ? fromQuery : `/article/${fromQuery}`;
  }
  const url = String(req.url || '').split('?')[0];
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
    const html = renderShareHtml(article, requestOrigin(req));
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
    res.end(html);
  } catch (err) {
    console.error('Share preview failed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Preview unavailable');
  }
}
