import { createClient } from '@supabase/supabase-js';
import {
  liveSitemapArticles,
  sitemapArticlesXml,
  sitemapIndexXml,
  sitemapNewsXml,
  sitemapPagesXml,
  type SitemapArticle,
} from '../src/server/sitemaps';

type NodeReq = {
  url?: string;
  query?: Record<string, unknown>;
};

type NodeRes = {
  statusCode: number;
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

function query(req: NodeReq, key: string): string {
  const raw = req.query?.[key];
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim();
  const match = String(req.url || '').match(new RegExp(`[?&]${key}=([^&]+)`, 'i'));
  return match?.[1] ? decodeURIComponent(match[1]).trim() : '';
}

function origin(): string {
  return (
    env('APP_URL', 'PUBLIC_ORIGIN') || 'https://www.genztvnews.co.ke'
  ).replace(/\/+$/, '');
}

function sendXml(res: NodeRes, body: string) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    'public, max-age=60, s-maxage=120, must-revalidate'
  );
  res.end(body);
}

async function loadLive() {
  const url = env('SUPABASE_URL', 'VITE_SUPABASE_URL').replace(/\/+$/, '');
  const key = env(
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_ANON_KEY',
    'VITE_SUPABASE_ANON_KEY'
  );
  if (!url || !key) return { rows: [] as SitemapArticle[], categories: [] as string[] };

  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [articles, settings] = await Promise.all([
    db
      .from('articles')
      .select(
        'title, slug, published_at, updated_at, image_url, is_breaking, is_featured'
      )
      .order('published_at', { ascending: false }),
    db.from('site_settings').select('categories').eq('id', 'default').maybeSingle(),
  ]);

  return {
    rows: liveSitemapArticles((articles.data || []) as SitemapArticle[]),
    categories: Array.isArray(settings.data?.categories)
      ? settings.data.categories.map(String).filter(Boolean)
      : [],
  };
}

export default async function handler(req: NodeReq, res: NodeRes) {
  const kind = query(req, 'kind').toLowerCase() || 'index';
  try {
    const { rows, categories } = await loadLive();
    const host = origin();
    if (kind === 'pages') return sendXml(res, sitemapPagesXml(host, categories));
    if (kind === 'articles') return sendXml(res, sitemapArticlesXml(host, rows));
    if (kind === 'news') return sendXml(res, sitemapNewsXml(host, rows));
    const latest = rows[0]?.updated_at || rows[0]?.published_at || null;
    return sendXml(res, sitemapIndexXml(host, latest));
  } catch (err) {
    console.error('Live sitemap failed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Sitemap unavailable');
  }
}
