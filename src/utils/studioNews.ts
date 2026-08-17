import type { Article } from '../types';
import { generateTagsFromText, computeFeedFlags } from './articleMeta';
import { buildAuthorFromName } from './author';
import { mapArticle, readTimeFromContent, type ArticleRow } from '../server/articles';
import { studioSupabase } from './studioClient';
import type { PublishResult } from '../components/AdminStudio';
import { getStaffProfile } from './adminAuth';

function clampText(value: unknown, max: number, fallback = ''): string {
  const text = String(value ?? fallback)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (!text) return fallback;
  return text.slice(0, max);
}

function sanitizeMediaUrl(value: unknown, max = 2048): string {
  const raw = clampText(value, max, '');
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return '';
    return u.toString();
  } catch {
    return '';
  }
}

function sanitizeTags(input: unknown, maxTags = 4, maxLen = 32): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    const tag = clampText(String(item).replace(/^#/, ''), maxLen, '');
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= maxTags) break;
  }
  return out;
}

function randomCode(length = 6): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let result = '';
  for (let i = 0; i < length; i++) result += chars.charAt(bytes[i] % chars.length);
  return result;
}

function makeSlug(title: string): string {
  const code = randomCode(6);
  const words = String(title || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 7)
    .join('-');
  return `/article/${words || 'article'}-${code}`;
}

function bylineName(fallback: unknown): string {
  const profile = getStaffProfile();
  if (profile?.role === 'editor' && profile.displayName) return profile.displayName;
  return clampText(fallback, 80, profile?.displayName || 'GenZ TV Editorial');
}

function rlsHint(message: string): string {
  if (/row-level security|permission denied|42501/i.test(message)) {
    return 'Staff write access is not enabled in the database. Run supabase/migrations/006_studio_writes.sql in the Supabase SQL editor.';
  }
  return message;
}

async function studioFunction(
  action: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> } | null> {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const anon = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  let token = '';
  try {
    token = sessionStorage.getItem('genztv_admin_token') || '';
  } catch {
    token = '';
  }
  if (!url || !anon || !token) return null;
  try {
    const { ensureFreshAdminToken } = await import('./adminAuth');
    const fresh = await ensureFreshAdminToken();
    if (!fresh) return { ok: false, status: 401, data: { error: 'Session expired. Sign in again.' } };
    const res = await fetch(`${url}/functions/v1/admin-auth`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anon,
        Authorization: `Bearer ${fresh}`,
      },
      body: JSON.stringify({ action, ...body }),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return null;
  }
}

function functionError(result: { status: number; data: Record<string, unknown> }): string {
  const fromServer = String(result.data.error || '').trim();
  if (/email and password/i.test(fromServer)) {
    return 'Redeploy the admin-auth Edge Function so studio can save and delete: supabase functions deploy admin-auth';
  }
  return fromServer || `Studio request failed (${result.status}).`;
}

export function canUseStudioSupabase(): boolean {
  return Boolean(studioSupabase());
}

export async function studioDeleteArticle(id: string): Promise<PublishResult> {
  const fn = await studioFunction('delete-article', { id });
  if (fn?.ok) return { ok: true, article: { id } as Article };
  if (fn && !/email and password/i.test(String(fn.data.error || ''))) {
    return { ok: false, error: functionError(fn) };
  }

  const db = studioSupabase();
  if (!db) {
    return {
      ok: false,
      error:
        fn
          ? functionError(fn)
          : 'Redeploy the admin-auth Edge Function: supabase functions deploy admin-auth',
    };
  }

  await db.from('comments').delete().eq('article_id', id);
  const { data, error } = await db.from('articles').delete().eq('id', id).select('id');
  if (error) return { ok: false, error: rlsHint(error.message) };
  if (!data?.length) {
    return {
      ok: false,
      error:
        'Delete was blocked. Redeploy admin-auth with: supabase functions deploy admin-auth',
    };
  }
  return { ok: true, article: { id } as Article };
}

export async function studioUpdateArticle(
  id: string,
  articleData: Record<string, unknown>
): Promise<PublishResult> {
  const fn = await studioFunction('update-article', { id, article: articleData });
  if (fn?.ok && fn.data.article) {
    return { ok: true, article: fn.data.article as Article };
  }
  if (fn && !/email and password/i.test(String(fn.data.error || ''))) {
    return { ok: false, error: functionError(fn) };
  }

  const db = studioSupabase();
  if (!db) return { ok: false, error: 'Not signed in.' };

  const { data: current, error: findError } = await db
    .from('articles')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (findError) return { ok: false, error: rlsHint(findError.message) };
  if (!current) return { ok: false, error: 'Article not found' };

  const title = clampText(articleData.title || current.title, 200, current.title);
  const subtitle = clampText(
    articleData.subtitle ?? current.subtitle,
    500,
    current.subtitle || ''
  );
  const category =
    clampText(articleData.category || current.category, 60, current.category) ||
    current.category;
  const content = clampText(articleData.content || current.content, 200000, current.content);
  let slug = current.slug as string;
  if (articleData.title && clampText(articleData.title, 200, '') !== current.title) {
    slug = makeSlug(title);
  }
  const tags = Array.isArray(articleData.tags)
    ? sanitizeTags(articleData.tags)
    : generateTagsFromText([title, subtitle, content].filter(Boolean).join('\n'), category);

  const { data: others } = await db.from('articles').select('id, is_featured');
  const flags = computeFeedFlags(
    title,
    subtitle,
    (others || [])
      .filter((row) => row.id !== id)
      .map((row) => ({ isFeatured: Boolean(row.is_featured) })),
    { isUpdate: true, currentlyFeatured: Boolean(current.is_featured) }
  );
  const isBreaking =
    articleData.isTopNews !== undefined
      ? Boolean(articleData.isTopNews)
      : articleData.isBreaking !== undefined
        ? Boolean(articleData.isBreaking)
        : flags.isBreaking;

  if (flags.isFeatured) {
    await db.from('articles').update({ is_featured: false }).eq('is_featured', true).neq('id', id);
  }

  const author = buildAuthorFromName(
    bylineName(articleData.authorName || current.author?.name || 'Staff'),
    getStaffProfile()?.role === 'editor'
      ? 'Editor'
      : current.author?.role || 'Staff Writer'
  );

  const { data: updated, error } = await db
    .from('articles')
    .update({
      title,
      subtitle,
      slug,
      category,
      content,
      image_url:
        articleData.imageUrl !== undefined
          ? sanitizeMediaUrl(articleData.imageUrl) || current.image_url
          : current.image_url,
      image_caption:
        articleData.imageCaption !== undefined
          ? clampText(articleData.imageCaption, 300, '')
          : current.image_caption,
      is_breaking: isBreaking,
      is_featured: flags.isFeatured,
      tags,
      video_url:
        articleData.videoUrl !== undefined
          ? sanitizeMediaUrl(articleData.videoUrl) || null
          : current.video_url,
      author,
      read_time: readTimeFromContent(content),
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) return { ok: false, error: rlsHint(error.message) };
  return { ok: true, article: mapArticle(updated as ArticleRow) };
}

export async function studioCreateArticle(
  articleData: Record<string, unknown>
): Promise<PublishResult> {
  const fn = await studioFunction('create-article', { article: articleData });
  if (fn?.ok && fn.data.article) {
    return { ok: true, article: fn.data.article as Article };
  }
  if (fn && !/email and password/i.test(String(fn.data.error || ''))) {
    return { ok: false, error: functionError(fn) };
  }

  const db = studioSupabase();
  if (!db) return { ok: false, error: 'Not signed in.' };

  const title = clampText(articleData.title, 200, '');
  const content = clampText(articleData.content, 200000, '');
  if (!title || !content) {
    return { ok: false, error: 'Title and content are required' };
  }
  const subtitle = clampText(articleData.subtitle, 500, '');
  const category = clampText(articleData.category, 60, 'Politics') || 'Politics';
  const tags = Array.isArray(articleData.tags)
    ? sanitizeTags(articleData.tags)
    : generateTagsFromText([title, subtitle, content].filter(Boolean).join('\n'), category);

  const { data: existing } = await db.from('articles').select('is_featured');
  const flags = computeFeedFlags(
    title,
    subtitle,
    (existing || []).map((row) => ({ isFeatured: Boolean(row.is_featured) }))
  );
  const isBreaking =
    articleData.isTopNews !== undefined
      ? Boolean(articleData.isTopNews)
      : articleData.isBreaking !== undefined
        ? Boolean(articleData.isBreaking)
        : flags.isBreaking;

  if (flags.isFeatured) {
    await db.from('articles').update({ is_featured: false }).eq('is_featured', true);
  }

  const { data: created, error } = await db
    .from('articles')
    .insert({
      title,
      subtitle,
      slug: makeSlug(title),
      category,
      author: buildAuthorFromName(
        bylineName(articleData.authorName) || 'GenZ TV Editorial',
        getStaffProfile()?.role === 'editor' ? 'Editor' : 'Staff Writer'
      ),
      read_time: readTimeFromContent(content),
      image_url:
        sanitizeMediaUrl(articleData.imageUrl) ||
        (articleData.videoUrl
          ? ''
          : 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&q=80&w=1200'),
      image_caption: clampText(articleData.imageCaption, 300, ''),
      content,
      summary_bullets: [
        'Breaking news report published on GenZ TV News.',
        'Read full analysis and community discussions below.',
      ],
      views: 1,
      likes: 0,
      is_trending: false,
      is_breaking: isBreaking,
      is_featured: flags.isFeatured,
      tags,
      video_url: sanitizeMediaUrl(articleData.videoUrl) || null,
      published_at: new Date().toISOString(),
    })
    .select('*')
    .single();

  if (error) return { ok: false, error: rlsHint(error.message) };
  return { ok: true, article: mapArticle(created as ArticleRow) };
}
