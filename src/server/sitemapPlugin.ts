import fs from 'fs';
import path from 'path';
import type { Plugin } from 'vite';
import { createClient } from '@supabase/supabase-js';
import { buildSitemapFiles, type SitemapArticle } from './sitemaps';

const ORIGIN = (
  process.env.APP_URL ||
  process.env.PUBLIC_ORIGIN ||
  'https://www.genztvnews.co.ke'
).replace(/\/+$/, '');

async function loadLiveSitemapData(): Promise<{
  rows: SitemapArticle[];
  categories: string[];
}> {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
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

  return {
    rows: (articles.data || []) as SitemapArticle[],
    categories: Array.isArray(settings.data?.categories)
      ? settings.data.categories.map(String).filter(Boolean)
      : [],
  };
}

export function sitemapBuildPlugin(): Plugin {
  return {
    name: 'genztv-sitemaps',
    apply: 'build',
    async closeBundle() {
      try {
        const { rows, categories } = await loadLiveSitemapData();
        const files = buildSitemapFiles(ORIGIN, rows, categories);
        const outDir = path.resolve(process.cwd(), 'dist');
        fs.mkdirSync(outDir, { recursive: true });
        for (const [name, body] of Object.entries(files)) {
          fs.writeFileSync(path.join(outDir, name), body, 'utf8');
        }
        console.log(
          `[sitemaps] wrote ${Object.keys(files).length} files (${rows.length} articles)`
        );
      } catch (err) {
        console.error('[sitemaps] build skipped:', err);
      }
    },
  };
}
