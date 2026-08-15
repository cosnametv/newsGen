import { createClient } from '@supabase/supabase-js';
import type { IncomingMessage, ServerResponse } from 'http';
import {
  sitemapArticlesXml,
  sitemapIndexXml,
  sitemapNewsXml,
  sitemapPagesXml,
  type SitemapArticle,
} from '../src/server/sitemaps';

const ORIGIN = (
  process.env.APP_URL ||
  process.env.PUBLIC_ORIGIN ||
  'https://www.genztvnews.co.ke'
).replace(/\/+$/, '');

type SitemapKind = 'index' | 'pages' | 'articles' | 'news';

function sendXml(res: ServerResponse, body: string, status = 200) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
  res.end(body);
}

function kindFrom(req: IncomingMessage & { query?: Record<string, string | string[]> }): SitemapKind {
  const raw = req.query?.kind;
  const kind = Array.isArray(raw) ? raw[0] : raw;
  if (kind === 'pages' || kind === 'articles' || kind === 'news' || kind === 'index') {
    return kind;
  }
  const url = req.url || '';
  if (url.includes('sitemap-pages')) return 'pages';
  if (url.includes('sitemap-articles')) return 'articles';
  if (url.includes('sitemap-news')) return 'news';
  return 'index';
}

function supabase() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function loadSitemapData(): Promise<{
  rows: SitemapArticle[];
  categories: string[];
}> {
  const db = supabase();
  if (!db) return { rows: [], categories: [] };

  const [articles, settings] = await Promise.all([
    db
      .from('articles')
      .select(
        'title, slug, published_at, updated_at, image_url, is_breaking, is_featured'
      )
      .order('published_at', { ascending: false }),
    db.from('site_settings').select('categories').eq('id', 'default').maybeSingle(),
  ]);

  const rows = (articles.data || []) as SitemapArticle[];
  const categories = Array.isArray(settings.data?.categories)
    ? settings.data.categories.map(String).filter(Boolean)
    : [];
  return { rows, categories };
}

export default async function handler(
  req: IncomingMessage & { query?: Record<string, string | string[]> },
  res: ServerResponse
) {
  const kind = kindFrom(req);
  try {
    const { rows, categories } = await loadSitemapData();
    const latest = rows[0]?.updated_at || rows[0]?.published_at || null;
    const body =
      kind === 'pages'
        ? sitemapPagesXml(ORIGIN, categories)
        : kind === 'articles'
          ? sitemapArticlesXml(ORIGIN, rows)
          : kind === 'news'
            ? sitemapNewsXml(ORIGIN, rows)
            : sitemapIndexXml(ORIGIN, latest);
    sendXml(res, body);
  } catch (err) {
    console.error('Sitemap function failed:', err);
    sendXml(
      res,
      kind === 'pages'
        ? sitemapPagesXml(ORIGIN, [])
        : kind === 'articles'
          ? sitemapArticlesXml(ORIGIN, [])
          : kind === 'news'
            ? sitemapNewsXml(ORIGIN, [])
            : sitemapIndexXml(ORIGIN, null)
    );
  }
}
