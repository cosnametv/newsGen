import type { IncomingMessage, ServerResponse } from 'http';
import { generateSlug } from '../utils/slug';
import { generateTagsFromText, computeFeedFlags } from '../utils/articleMeta';
import { pickTrendingIds } from '../utils/trending';
import { buildAuthorFromName } from '../utils/author';
import {
  ARTICLE_LIST_COLUMNS,
  ArticleRow,
  mapArticle,
  readTimeFromContent,
} from './articles';
import { getBearerToken, getSupabaseAdmin, getSupabasePublishable } from './supabase';
import { getStaffRecord, isRegisteredAdmin } from './adminRoster';
import { slugLookupCandidates } from '../utils/routeMatch';
import {
  getArticlePerformance,
  getSiteTodayViews,
  getWeeklyViewsByArticle,
  recordArticleView,
} from './articleViews';

const LIMITS = {
  title: 200,
  subtitle: 500,
  content: 200_000,
  category: 60,
  authorName: 80,
  imageCaption: 300,
  tags: 4,
  settingsList: 40,
  settingsItem: 60,
  search: 80,
  slugQuery: 200,
} as const;

export type VercelLikeReq = IncomingMessage & {
  method?: string;
  url?: string;
  query?: Record<string, string | string[]>;
  body?: unknown;
  headers: IncomingMessage['headers'];
};

export function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function sendJsonCached(
  res: ServerResponse,
  status: number,
  body: unknown,
  cacheControl: string
) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.end(JSON.stringify(body));
}

export function queryValue(
  query: VercelLikeReq['query'],
  key: string
): string {
  const raw = query?.[key];
  return String(Array.isArray(raw) ? raw[0] : raw || '').trim();
}

export function requestPathParts(req: VercelLikeReq): string[] {
  const raw = req.query?.path;
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw === 'string' && raw) return raw.split('/').filter(Boolean);
  const url = String(req.url || '').split('?')[0];
  const after = url.replace(/^\/api\/news\/?/i, '');
  return after ? after.split('/').filter(Boolean) : [];
}

function clampText(value: unknown, max: number, fallback = ''): string {
  const text = String(value ?? fallback)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (!text) return fallback;
  return text.slice(0, max);
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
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

function readBody(req: VercelLikeReq): Record<string, unknown> {
  const body = req.body;
  if (body && typeof body === 'object' && !Buffer.isBuffer(body)) {
    return body as Record<string, unknown>;
  }
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

async function requireAdmin(req: VercelLikeReq): Promise<
  { ok: true } | { ok: false; status: number; error: string }
> {
  const token = getBearerToken(req);
  if (!token) return { ok: false, status: 401, error: 'Unauthorized. Please sign in.' };
  const { data, error } = await getSupabasePublishable().auth.getUser(token);
  if (error || !data.user || !(await isRegisteredAdmin(data.user.id))) {
    return { ok: false, status: 401, error: 'Unauthorized. Please sign in.' };
  }
  return { ok: true };
}

async function listArticleRows(filters: {
  category?: string;
  search?: string;
}): Promise<ArticleRow[]> {
  const db = getSupabaseAdmin();
  let query = db.from('articles').select(ARTICLE_LIST_COLUMNS).order('published_at', {
    ascending: false,
  });
  if (filters.category && filters.category !== 'All') {
    query = query.ilike('category', filters.category);
  }
  const { data, error } = await query;
  if (error) throw error;
  let rows = ((data || []) as unknown) as ArticleRow[];
  if (filters.search?.trim()) {
    const q = filters.search.toLowerCase().trim();
    rows = rows.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.subtitle || '').toLowerCase().includes(q) ||
        (a.content || '').toLowerCase().includes(q) ||
        (a.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }
  return rows;
}

async function recomputeTrendingFlags() {
  const db = getSupabaseAdmin();
  const withRead = await db
    .from('articles')
    .select('id, views, read_seconds, published_at, read_time, is_trending');
  const rows = (withRead.data || []) as Array<{
    id: string;
    views: number;
    read_seconds?: number;
    published_at: string;
    read_time: string;
    is_trending: boolean;
  }>;
  const weeklyViews = await getWeeklyViewsByArticle();
  const hasWeekly = weeklyViews.size > 0;
  const weekCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const trendingIds = pickTrendingIds(
    rows.map((r) => {
      const rollingViews = weeklyViews.get(r.id) || 0;
      const publishedMs = new Date(r.published_at).getTime();
      const recent = Number.isFinite(publishedMs) && publishedMs >= weekCutoff;
      const views7d = hasWeekly ? rollingViews : recent ? r.views || 0 : 0;
      return {
        id: r.id,
        views: views7d,
        readSeconds: views7d > 0 ? r.read_seconds || 0 : 0,
        publishedAt: r.published_at,
        readTime: r.read_time,
      };
    })
  );
  await Promise.all(
    rows
      .filter((r) => Boolean(r.is_trending) !== trendingIds.has(r.id))
      .map((r) =>
        db.from('articles').update({ is_trending: trendingIds.has(r.id) }).eq('id', r.id)
      )
  );
}

async function clearOtherFeatured(exceptId?: string) {
  const db = getSupabaseAdmin();
  let query = db.from('articles').update({ is_featured: false }).eq('is_featured', true);
  if (exceptId) query = query.neq('id', exceptId);
  await query;
}

async function ensureUniqueSlug(title: string, excludeId?: string) {
  let finalSlug = generateSlug(title);
  const db = getSupabaseAdmin();
  for (let attempt = 0; attempt < 10; attempt++) {
    const { data } = await db.from('articles').select('id, slug').ilike('slug', finalSlug);
    const clash = (data || []).find((row) => !excludeId || row.id !== excludeId);
    if (!clash) return finalSlug;
    finalSlug = generateSlug(title);
  }
  return finalSlug;
}

export async function handleNewsCollection(req: VercelLikeReq, res: ServerResponse) {
  try {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'GET') {
      const wantsRefresh = queryValue(req.query, 'refresh') === '1';
      let bypassCache = false;
      if (wantsRefresh) {
        const auth = await requireAdmin(req);
        bypassCache = 'ok' in auth && auth.ok;
      }
      const rows = await listArticleRows({
        category: queryValue(req.query, 'category'),
        search: queryValue(req.query, 'search'),
      });
      const weeklyMap =
        rows.length > 0 ? await getWeeklyViewsByArticle() : new Map<string, number>();
      sendJsonCached(
        res,
        200,
        rows.map((row) =>
          mapArticle({
            ...row,
            weekly_views: weeklyMap.has(row.id) ? weeklyMap.get(row.id) : undefined,
            comments: [],
          })
        ),
        bypassCache
          ? 'no-store'
          : 'public, max-age=60, s-maxage=300, stale-while-revalidate=900'
      );
      return;
    }
    if (method === 'POST') {
      const auth = await requireAdmin(req);
      if ('error' in auth) {
        sendJson(res, auth.status, { error: auth.error });
        return;
      }
      const data = readBody(req);
      const title = clampText(data.title, LIMITS.title, '');
      const content = clampText(data.content, LIMITS.content, '');
      if (!title || !content) {
        sendJson(res, 400, { error: 'Title and content are required' });
        return;
      }
      const subtitle = clampText(data.subtitle, LIMITS.subtitle, '');
      const category =
        clampText(data.category, LIMITS.category, 'Politics') || 'Politics';
      const tags = Array.isArray(data.tags)
        ? sanitizeTags(data.tags, LIMITS.tags)
        : generateTagsFromText([title, subtitle, content].filter(Boolean).join('\n'), category);
      const existing = await listArticleRows({});
      const flags = computeFeedFlags(
        title,
        subtitle,
        existing.map((r) => ({ isFeatured: r.is_featured }))
      );
      const isBreaking =
        data.isTopNews !== undefined
          ? Boolean(data.isTopNews)
          : data.isBreaking !== undefined
            ? Boolean(data.isBreaking)
            : flags.isBreaking;
      if (flags.isFeatured) await clearOtherFeatured();
      const insert = {
        title,
        subtitle,
        slug: await ensureUniqueSlug(title),
        category,
        author: buildAuthorFromName(
          clampText(data.authorName, LIMITS.authorName, 'GenZ TV Editorial') ||
            'GenZ TV Editorial'
        ),
        read_time: readTimeFromContent(content),
        image_url: sanitizeMediaUrl(data.imageUrl) || '',
        image_caption: clampText(data.imageCaption, LIMITS.imageCaption, ''),
        content,
        summary_bullets: [
          'Breaking news report published on GenZ TV News.',
          'Read full analysis and community discussions below.',
        ],
        views: 0,
        likes: 0,
        is_trending: false,
        is_breaking: isBreaking,
        is_featured: flags.isFeatured,
        tags,
        video_url: sanitizeMediaUrl(data.videoUrl) || null,
        published_at: new Date().toISOString(),
      };
      const { data: created, error } = await getSupabaseAdmin()
        .from('articles')
        .insert(insert)
        .select('*')
        .single();
      if (error) throw error;
      await recomputeTrendingFlags();
      sendJson(res, 201, mapArticle(created as ArticleRow));
      return;
    }
    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error('News collection failed:', err);
    sendJson(res, 500, { error: 'Failed to process news request' });
  }
}

export async function handleNewsItem(req: VercelLikeReq, res: ServerResponse) {
  const method = (req.method || 'GET').toUpperCase();
  const parts = requestPathParts(req);
  try {
    if (parts[0] === 'stats') {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }
      const auth = await requireAdmin(req);
      if ('error' in auth) {
        sendJson(res, auth.status, { error: auth.error });
        return;
      }
      const today = await getSiteTodayViews();
      sendJson(res, 200, { today });
      return;
    }
    if (parts[0] === 'by-slug') {
      const slug = queryValue(req.query, 'slug').slice(0, LIMITS.slugQuery);
      if (!slug) {
        sendJson(res, 400, { error: 'Missing slug' });
        return;
      }
      const db = getSupabaseAdmin();
      let found: ArticleRow | null = null;
      for (const candidate of slugLookupCandidates(slug, LIMITS.slugQuery)) {
        const { data, error } = await db
          .from('articles')
          .select('*, comments(*)')
          .ilike('slug', candidate)
          .maybeSingle();
        if (error) throw error;
        if (data) {
          found = data as ArticleRow;
          break;
        }
      }
      if (!found) {
        sendJson(res, 404, { error: 'Article not found' });
        return;
      }
      sendJsonCached(
        res,
        200,
        mapArticle(found),
        'public, max-age=60, s-maxage=600, stale-while-revalidate=1800'
      );
      return;
    }

    const id = parts[0] || '';
    if (!isUuid(id)) {
      sendJson(res, 400, { error: 'Invalid article id.' });
      return;
    }

    if (parts[1] === 'view') {
      if (method !== 'POST') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }
      const total = await recordArticleView(id);
      if (total == null) {
        sendJson(res, 404, { error: 'Article not found' });
        return;
      }
      await recomputeTrendingFlags();
      sendJson(res, 200, { ok: true, views: total });
      return;
    }

    if (parts[1] === 'performance') {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }
      const auth = await requireAdmin(req);
      if ('error' in auth) {
        sendJson(res, auth.status, { error: auth.error });
        return;
      }
      const stats = await getArticlePerformance(id);
      if (!stats) {
        sendJson(res, 404, { error: 'Article not found' });
        return;
      }
      sendJson(res, 200, stats);
      return;
    }

    if (method === 'GET') {
      const { data, error } = await getSupabaseAdmin()
        .from('articles')
        .select('*, comments(*)')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        sendJson(res, 404, { error: 'Article not found' });
        return;
      }
      sendJsonCached(
        res,
        200,
        mapArticle(data as ArticleRow),
        'public, max-age=60, s-maxage=600, stale-while-revalidate=1800'
      );
      return;
    }

    const auth = await requireAdmin(req);
    if ('error' in auth) {
      sendJson(res, auth.status, { error: auth.error });
      return;
    }

    if (method === 'DELETE') {
      const { data, error } = await getSupabaseAdmin()
        .from('articles')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data?.length) {
        sendJson(res, 404, { error: 'Article not found' });
        return;
      }
      await recomputeTrendingFlags();
      sendJson(res, 200, { success: true });
      return;
    }

    if (method === 'PUT') {
      const db = getSupabaseAdmin();
      const { data: current, error: findError } = await db
        .from('articles')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (findError) throw findError;
      if (!current) {
        sendJson(res, 404, { error: 'Article not found' });
        return;
      }
      const data = readBody(req);
      const title = clampText(data.title || current.title, LIMITS.title, current.title);
      const subtitle = clampText(
        data.subtitle ?? current.subtitle,
        LIMITS.subtitle,
        current.subtitle || ''
      );
      const category =
        clampText(data.category || current.category, LIMITS.category, current.category) ||
        current.category;
      const content = clampText(
        data.content || current.content,
        LIMITS.content,
        current.content
      );
      let newSlug = current.slug;
      if (data.title && clampText(data.title, LIMITS.title, '') !== current.title) {
        newSlug = await ensureUniqueSlug(title, current.id);
      }
      const tags = Array.isArray(data.tags)
        ? sanitizeTags(data.tags, LIMITS.tags)
        : generateTagsFromText(
            [title, subtitle, content].filter(Boolean).join('\n'),
            category
          );
      const others = (await listArticleRows({})).filter((a) => a.id !== current.id);
      const flags = computeFeedFlags(
        title,
        subtitle,
        others.map((r) => ({ isFeatured: r.is_featured })),
        { isUpdate: true, currentlyFeatured: current.is_featured }
      );
      const isBreaking =
        data.isTopNews !== undefined
          ? Boolean(data.isTopNews)
          : data.isBreaking !== undefined
            ? Boolean(data.isBreaking)
            : flags.isBreaking;
      if (flags.isFeatured) await clearOtherFeatured(current.id);
      const author = data.authorName
        ? buildAuthorFromName(
            clampText(data.authorName, LIMITS.authorName, current.author?.name || 'Staff'),
            current.author?.role || 'Staff Writer'
          )
        : current.author;
      const { data: updated, error } = await db
        .from('articles')
        .update({
          title,
          subtitle,
          slug: newSlug,
          category,
          content,
          image_url:
            data.imageUrl !== undefined
              ? sanitizeMediaUrl(data.imageUrl) || current.image_url
              : current.image_url,
          image_caption:
            data.imageCaption !== undefined
              ? clampText(data.imageCaption, LIMITS.imageCaption, '')
              : current.image_caption,
          is_trending: current.is_trending,
          is_breaking: isBreaking,
          is_featured: flags.isFeatured,
          tags,
          video_url:
            data.videoUrl !== undefined
              ? sanitizeMediaUrl(data.videoUrl) || null
              : current.video_url,
          author,
          read_time: readTimeFromContent(content),
        })
        .eq('id', current.id)
        .select('*')
        .single();
      if (error) throw error;
      await recomputeTrendingFlags();
      sendJson(res, 200, mapArticle(updated as ArticleRow));
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error('News item failed:', err);
    const extra = parts[1] || '';
    let message = 'Failed to update article';
    if (extra === 'view') message = 'Failed to record view';
    else if (extra === 'performance') message = 'Failed to load performance';
    else if (method === 'GET') message = 'Failed to load article';
    else if (method === 'DELETE') message = 'Failed to delete article';
    sendJson(res, 500, { error: message });
  }
}

export async function handleSettings(req: VercelLikeReq, res: ServerResponse) {
  try {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'GET') {
      const { data, error } = await getSupabaseAdmin()
        .from('site_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (error) throw error;
      sendJsonCached(
        res,
        200,
        {
          authors: data?.authors || ['Kevine Omondi', 'GenZ TV Editorial'],
          defaultAuthor: data?.default_author || 'Kevine Omondi',
          categories: data?.categories || ['Politics', 'Business', 'Tech & AI', 'Sports', 'Global'],
        },
        'public, max-age=300, s-maxage=900, stale-while-revalidate=1800'
      );
      return;
    }
    if (method === 'PUT') {
      const auth = await requireAdmin(req);
      if ('error' in auth) {
        sendJson(res, auth.status, { error: auth.error });
        return;
      }
      const token = getBearerToken(req);
      const { data: userData } = token
        ? await getSupabasePublishable().auth.getUser(token)
        : { data: { user: null } };
      const profile = await getStaffRecord(userData.user?.id);
      if (!profile || profile.role !== 'admin') {
        sendJson(res, 403, { error: 'Only admins can change site settings.' });
        return;
      }
      const body = readBody(req);
      const authors = Array.isArray(body.authors)
        ? body.authors
            .map((a) => clampText(a, LIMITS.settingsItem, ''))
            .filter(Boolean)
            .slice(0, LIMITS.settingsList)
        : [];
      const categories = Array.isArray(body.categories)
        ? body.categories
            .map((c) => clampText(c, LIMITS.settingsItem, ''))
            .filter(Boolean)
            .slice(0, LIMITS.settingsList)
        : [];
      const defaultAuthor = clampText(
        body.defaultAuthor || authors[0] || '',
        LIMITS.settingsItem,
        authors[0] || ''
      );
      if (authors.length === 0 || categories.length === 0) {
        sendJson(res, 400, { error: 'Authors and categories are required.' });
        return;
      }
      const { data, error } = await getSupabaseAdmin()
        .from('site_settings')
        .upsert({
          id: 'default',
          authors,
          default_author: authors.includes(defaultAuthor) ? defaultAuthor : authors[0],
          categories,
        })
        .select('*')
        .single();
      if (error) throw error;
      sendJson(res, 200, {
        authors: data.authors,
        defaultAuthor: data.default_author,
        categories: data.categories,
      });
      return;
    }
    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error('Settings failed:', err);
    sendJson(res, 500, { error: 'Failed to save settings' });
  }
}
