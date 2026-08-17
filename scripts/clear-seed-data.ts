/**
 * Remove dummy/seed test articles from Supabase.
 * Usage: npx tsx scripts/clear-seed-data.ts
 */
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const url = process.env.SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const SEED_SLUGS = [
  '/article/Explore-Google-models-12HFJF',
  '/article/Kenyan-GenZ-Tech-Leaders-Launch-AI-Hub-98X2P4',
  '/article/National-Youth-Dialogue-GenZ-Demands-77A09K',
  '/article/Creative-Economy-Boom-Kenyan-Creators-44M91L',
  '/article/Green-Tech-Revolution-Youth-Solar-88Q31Z',
  '/article/Harambee-Stars-Qualify-Youth-Squad-11K990',
];

const SEED_TITLES = [
  'Explore Google models',
  'Kenyan GenZ Tech Leaders Launch AI Innovation Hub in Nairobi',
  'National Youth Dialogue: GenZ Demands Transparency and Digital Governance',
  'Creative Economy Boom: How Kenyan Digital Creators are Monetizing GenZ Pop Culture',
  'Green Tech Revolution: Youth-Led Solar Startups Powering Rural Schools',
  'Harambee Stars Qualify for Africa Cup: Youth Squad Shines',
];

async function main() {
  const { data: before, error: listError } = await db
    .from('articles')
    .select('id, title, slug')
    .order('published_at', { ascending: false });
  if (listError) throw listError;

  const rows = before || [];
  console.log(`Articles on site: ${rows.length}`);
  for (const row of rows) {
    console.log(`  - ${row.title} (${row.slug})`);
  }

  const { data: bySlug, error: slugError } = await db
    .from('articles')
    .delete()
    .in('slug', SEED_SLUGS)
    .select('id, title, slug');
  if (slugError) throw slugError;

  const { data: byTitle, error: titleError } = await db
    .from('articles')
    .delete()
    .in('title', SEED_TITLES)
    .select('id, title, slug');
  if (titleError) throw titleError;

  const removed = [...(bySlug || []), ...(byTitle || [])];
  console.log(`Deleted ${removed.length} dummy articles.`);

  const { data: after, error: afterError } = await db
    .from('articles')
    .select('id, title, slug')
    .order('published_at', { ascending: false });
  if (afterError) throw afterError;
  console.log(`Articles remaining: ${(after || []).length}`);
  for (const row of after || []) {
    console.log(`  - ${row.title} (${row.slug})`);
  }
}

main().catch((err) => {
  console.error('Clear seed failed:', err.message || err);
  process.exit(1);
});
