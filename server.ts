import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import multer from 'multer';
import helmet from 'helmet';
import { generateSlug } from './src/utils/slug';
import { generateTagsFromText, computeFeedFlags } from './src/utils/articleMeta';
import { pickTrendingIds } from './src/utils/trending';
import { buildAuthorFromName } from './src/utils/author';
import {
  getBearerToken,
  getSupabaseAdmin,
  getSupabasePublishable,
  isSupabaseConfigured,
} from './src/server/supabase';
import { isRegisteredAdmin } from './src/server/adminRoster';
import {
  handleAdminLogin,
  handleAdminLogout,
  handleAdminForgotPassword,
  handleAdminResetPassword,
  handleAdminSession,
  handleAdminStudioAction,
} from './src/server/adminAuthApi';
import {
  ARTICLE_LIST_COLUMNS,
  ArticleRow,
  mapArticle,
  readTimeFromContent,
} from './src/server/articles';
import {
  LIMITS,
  clampText,
  commentRateLimit,
  consumeEngagementBudget,
  engagementRateLimit,
  likeRateLimit,
  loginRateLimit,
  publicOrigin,
  requireArticleUuid,
  sanitizeMediaUrl,
  sanitizeTags,
  secureMediaObjectName,
  trustProxyIfNeeded,
  validateUploadedMedia,
  viewRateLimit,
  writeRateLimit,
} from './src/server/security';
import {
  robotsTxt,
  sitemapArticlesXml,
  sitemapIndexXml,
  sitemapNewsXml,
  sitemapPagesXml,
} from './src/server/sitemaps';
import {
  getArticlePerformance,
  getSiteTodayViews,
  getWeeklyViewsByArticle,
  recordArticleView,
} from './src/server/articleViews';
import {
  fetchShareArticle,
  handleSharePreview,
  isShareCrawler,
} from './src/server/sharePreview';

dotenv.config();

export const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isVercel = process.env.VERCEL === '1';
trustProxyIfNeeded(app);

// Vercel catch-all at /api/[...path] may strip the /api prefix; restore it
// so existing Express routes (/api/news, /api/settings, …) still match.
app.use((req, _res, next) => {
  if (!isVercel) return next();
  const url = req.url || '/';
  if (
    url.startsWith('/api') ||
    url.startsWith('/sitemap') ||
    url.startsWith('/robots.txt')
  ) {
    return next();
  }
  req.url = `/api${url.startsWith('/') ? url : `/${url}`}`;
  next();
});

app.use(
  helmet({
    contentSecurityPolicy: false, // Vite/dev + React assets; enable strict CSP at the CDN in production
    crossOriginEmbedderPolicy: false,
    frameguard: false, // Allow rendering inside the preview iframe
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);
app.disable('x-powered-by');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024,
    files: 1,
    fields: 5,
    parts: 8,
    fieldNameSize: 100,
    },
  });

app.use(express.json({ limit: '512kb' }));

async function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      error:
        'Database not configured. Add SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.',
    });
  }
  try {
    const token = getBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
    }
    const { data, error } = await getSupabasePublishable().auth.getUser(token);
    if (error || !data.user || !(await isRegisteredAdmin(data.user.id))) {
      return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
    }
    (req as express.Request & { userId?: string }).userId = data.user.id;
    next();
  } catch (err) {
    console.error('Auth check failed:', err);
    return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
  }
}

function normalizeSlugLookup(slug: string) {
  return slug.replace(/^\/article\/*/, '').toLowerCase();
}

async function listArticleRows(filters: {
  category?: string;
  search?: string;
  trending?: boolean;
  featured?: boolean;
}): Promise<ArticleRow[]> {
  if (!isSupabaseConfigured()) return [];
  const db = getSupabaseAdmin();
  let query = db.from('articles').select(ARTICLE_LIST_COLUMNS).order('published_at', {
    ascending: false,
  });

  if (filters.category && filters.category !== 'All') {
    query = query.ilike('category', filters.category);
  }
  if (filters.trending) query = query.eq('is_trending', true);
  if (filters.featured) query = query.eq('is_featured', true);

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

async function fetchArticleWithComments(
  match: { column: 'id' | 'slug'; value: string }
): Promise<ArticleRow | null> {
  if (!isSupabaseConfigured()) return null;
  const db = getSupabaseAdmin();

  if (match.column === 'id') {
    const { data, error } = await db
      .from('articles')
      .select('*, comments(*)')
      .eq('id', match.value)
      .maybeSingle();
    if (error) throw error;
    return (data as ArticleRow) || null;
  }

  const want = normalizeSlugLookup(match.value).slice(0, LIMITS.slugQuery);
  const candidates = [
    match.value.slice(0, LIMITS.slugQuery),
    want.startsWith('/') ? want : `/article/${want}`,
    `/article/${want.replace(/^\/article\/*/, '')}`,
  ];

  for (const candidate of [...new Set(candidates)]) {
    const { data, error } = await db
      .from('articles')
      .select('*, comments(*)')
      .ilike('slug', candidate)
      .maybeSingle();
    if (error) throw error;
    if (data) return data as ArticleRow;
  }

  // Fallback: normalized slug match without loading every comment row
  const { data: slim, error: slimError } = await db
    .from('articles')
    .select('id, slug')
    .limit(500);
  if (slimError) throw slimError;
  const hit = (slim || []).find((a) => {
    if (a.slug.toLowerCase() === match.value.toLowerCase()) return true;
    return normalizeSlugLookup(a.slug) === want;
  });
  if (!hit) return null;

  const { data, error } = await db
    .from('articles')
    .select('*, comments(*)')
    .eq('id', hit.id)
    .maybeSingle();
  if (error) throw error;
  return (data as ArticleRow) || null;
}

async function bumpViews(id: string) {
  const total = await recordArticleView(id);
  if (total == null) return null;
  await recomputeTrendingFlags();
  return total;
}

/**
 * Mark top articles as trending from views + accumulated reading time.
 */
async function recomputeTrendingFlags() {
  const db = getSupabaseAdmin();
  let rows: Array<{
    id: string;
    views: number;
    read_seconds?: number;
    published_at: string;
    read_time?: string;
    is_trending: boolean;
  }> = [];

  const withRead = await db
    .from('articles')
    .select('id, views, read_seconds, published_at, read_time, is_trending');

  if (withRead.error) {
    const fallback = await db
      .from('articles')
      .select('id, views, published_at, read_time, is_trending');
    if (fallback.error) {
      console.error('Trending recompute load failed:', fallback.error.message);
      return;
    }
    rows = (fallback.data || []) as typeof rows;
  } else {
    rows = (withRead.data || []) as typeof rows;
  }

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

  const updates = rows.filter(
    (r) => Boolean(r.is_trending) !== trendingIds.has(r.id)
  );

  await Promise.all(
    updates.map((r) =>
      db
        .from('articles')
        .update({ is_trending: trendingIds.has(r.id) })
        .eq('id', r.id)
    )
  );
  invalidateNewsCache();
}

const NEWS_CACHE_TTL_MS = 120_000;
const SETTINGS_CACHE_TTL_MS = 300_000;
const newsFeedCache = new Map<string, { at: number; body: unknown }>();
let settingsCache: { at: number; body: unknown } | null = null;

function invalidateNewsCache() {
  newsFeedCache.clear();
}

function invalidateSettingsCache() {
  settingsCache = null;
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

// --- Admin auth (Supabase Auth email + password) ---

app.post('/api/admin/login', loginRateLimit, async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      error:
        'Database not configured. Add SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.',
    });
  }
  const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
  const result = await handleAdminLogin(req.body || {}, ip);
  res.status(result.status).json(result.body);
});

app.post('/api/admin/forgot-password', loginRateLimit, async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      error:
        'Database not configured. Add SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.',
    });
  }
  const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
  const result = await handleAdminForgotPassword(req.body || {}, ip);
  res.status(result.status).json(result.body);
});

app.post('/api/admin/reset-password', loginRateLimit, async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      error:
        'Database not configured. Add SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.',
    });
  }
  const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
  const result = await handleAdminResetPassword(req.body || {}, ip);
  res.status(result.status).json(result.body);
});

app.post('/api/admin/logout', async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.status(200).json({ ok: true });
  }
  const result = await handleAdminLogout(req.headers.authorization);
  res.status(result.status).json(result.body);
});

app.get('/api/admin/session', async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.status(200).json({ authenticated: false });
  }
  const result = await handleAdminSession(req.headers.authorization);
  res.status(result.status).json(result.body);
});

app.post('/api/admin/studio', async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      error:
        'Database not configured. Add SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.',
    });
  }
  const body =
    req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const result = await handleAdminStudioAction(req.headers.authorization, body);
  res.status(result.status).json(result.body);
});

// --- Settings ---

app.get('/api/settings', async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
  if (!isSupabaseConfigured()) {
    return res.json({
      authors: ['Kevine Omondi', 'GenZ TV Editorial'],
      defaultAuthor: 'Kevine Omondi',
      categories: ['Politics', 'Business', 'Tech & AI', 'Sports', 'Global'],
    });
  }
  if (settingsCache && Date.now() - settingsCache.at < SETTINGS_CACHE_TTL_MS) {
    return res.json(settingsCache.body);
  }
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('site_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();
    if (error) throw error;
    const payload = !data
      ? {
          authors: ['Kevine Omondi', 'GenZ TV Editorial'],
          defaultAuthor: 'Kevine Omondi',
          categories: ['Politics', 'Business', 'Tech & AI', 'Sports', 'Global'],
        }
      : {
          authors: data.authors || [],
          defaultAuthor: data.default_author,
          categories: data.categories || [],
        };
    settingsCache = { at: Date.now(), body: payload };
    res.json(payload);
  } catch (err) {
    console.error('Load settings failed:', err);
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

app.put('/api/settings', requireAdmin, writeRateLimit, async (req, res) => {
  try {
    const authors = Array.isArray(req.body?.authors)
      ? req.body.authors
          .map((a: unknown) => clampText(a, LIMITS.settingsItem, ''))
          .filter(Boolean)
          .slice(0, LIMITS.settingsList)
      : [];
    const categories = Array.isArray(req.body?.categories)
      ? req.body.categories
          .map((c: unknown) => clampText(c, LIMITS.settingsItem, ''))
          .filter(Boolean)
          .slice(0, LIMITS.settingsList)
      : [];
    const defaultAuthor = clampText(
      req.body?.defaultAuthor || authors[0] || '',
      LIMITS.settingsItem,
      authors[0] || ''
    );

    if (authors.length === 0 || categories.length === 0) {
      return res.status(400).json({ error: 'Authors and categories are required.' });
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
    invalidateSettingsCache();
    res.json({
      authors: data.authors,
      defaultAuthor: data.default_author,
      categories: data.categories,
    });
  } catch (err) {
    console.error('Save settings failed:', err);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

// --- Media upload (Storage) ---

app.post(
  '/api/admin/media',
  requireAdmin,
  writeRateLimit,
  upload.single('file'),
  async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'No file uploaded.' });
      }

      const checked = validateUploadedMedia(file);
      if (checked.ok === false) {
        return res.status(400).json({ error: checked.error });
      }

      const objectPath = secureMediaObjectName(checked.ext);

      const db = getSupabaseAdmin();
      const { error: uploadError } = await db.storage
        .from('media')
        .upload(objectPath, file.buffer, {
          contentType: checked.contentType,
          cacheControl: '31536000',
          upsert: false,
        });

      if (uploadError) {
        console.error(uploadError);
        return res.status(500).json({ error: 'Upload failed.' });
      }

      const { data } = db.storage.from('media').getPublicUrl(objectPath);
      const fromField = path.basename(
        String((req.body && req.body.fileName) || '')
      );
      const fromMulter = path.basename(file.originalname || '');
      const rawName = fromMulter || fromField;
      const originalBase = rawName
        .replace(/[^a-zA-Z0-9._\-\s]/g, '')
        .trim();
      const looksGeneric =
        !originalBase || /^upload(\.[a-z0-9]+)?$/i.test(originalBase);
      const fieldClean = fromField
        .replace(/[^a-zA-Z0-9._\-\s]/g, '')
        .trim();
      const displayName =
        (!looksGeneric ? originalBase : '') ||
        fieldClean ||
        originalBase ||
        `upload${checked.ext}`;
      const title = displayName
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      res.status(201).json({
        url: data.publicUrl,
        type: checked.kind,
        path: objectPath,
        fileName: displayName,
        title,
      });
    } catch (err) {
      console.error('Media upload failed:', err);
      res.status(500).json({ error: 'Upload failed.' });
    }
  }
);

// --- News API ---

app.get('/api/news', async (req, res) => {
  const wantsRefresh = req.query.refresh === '1';
  let bypassCache = false;
  if (wantsRefresh) {
    const token = getBearerToken(req);
    if (token && isSupabaseConfigured()) {
      try {
        const { data, error } = await getSupabasePublishable().auth.getUser(token);
        if (!error && data.user && (await isRegisteredAdmin(data.user.id))) {
          bypassCache = true;
        }
      } catch {
        bypassCache = false;
      }
    }
  }
  res.set(
    'Cache-Control',
    bypassCache
      ? 'no-store'
      : 'public, max-age=60, s-maxage=300, stale-while-revalidate=900'
  );
  const category = req.query.category
    ? clampText(req.query.category, LIMITS.category, '')
    : undefined;
  const search = req.query.search
    ? clampText(req.query.search, LIMITS.search, '')
    : undefined;
  const trending = req.query.trending === 'true';
  const featured = req.query.featured === 'true';
  const cacheKey = `${category || ''}|${search || ''}|${trending ? '1' : '0'}|${featured ? '1' : '0'}`;

  if (!bypassCache) {
    const cached = newsFeedCache.get(cacheKey);
    if (cached && Date.now() - cached.at < NEWS_CACHE_TTL_MS) {
      return res.json(cached.body);
    }
  }

  try {
    const rows = await listArticleRows({ category, search, trending, featured });
    const weeklyMap = rows.length > 0 ? await getWeeklyViewsByArticle() : new Map<string, number>();
    const payload = rows.map((row) =>
      mapArticle({
        ...row,
        weekly_views: weeklyMap.has(row.id) ? weeklyMap.get(row.id) : undefined,
        comments: [],
      })
    );
    newsFeedCache.set(cacheKey, { at: Date.now(), body: payload });
    res.json(payload);
  } catch (err) {
    console.error('List news failed:', err);
    res.status(500).json({ error: 'Failed to load articles' });
  }
});

app.get('/api/news/by-slug', viewRateLimit, async (req, res) => {
  res.set('Cache-Control', 'public, max-age=60, s-maxage=600, stale-while-revalidate=1800');
  try {
    const slug = clampText(req.query.slug, LIMITS.slugQuery, '');
    if (!slug) {
      return res.status(400).json({ error: 'Slug parameter is required' });
    }

    const row = await fetchArticleWithComments({ column: 'slug', value: slug });
    if (!row) {
      return res.status(404).json({ error: 'Article not found' });
    }

    res.json(mapArticle(row));
  } catch (err) {
    console.error('Get by slug failed:', err);
    res.status(500).json({ error: 'Failed to load article' });
  }
});

app.post(
  '/api/news/:id/view',
  requireArticleUuid,
  viewRateLimit,
  async (req, res) => {
    if (!isSupabaseConfigured()) {
      return res.status(503).json({ error: 'Database not configured.' });
    }
    try {
      const total = await bumpViews(req.params.id);
      if (total == null) {
        return res.status(404).json({ error: 'Article not found' });
      }
      res.json({ ok: true, views: total });
    } catch (err) {
      console.error('Record view failed:', err);
      res.status(500).json({ error: 'Failed to record view' });
    }
  }
);

app.get('/api/news/stats/today', requireAdmin, async (_req, res) => {
  try {
    const today = await getSiteTodayViews();
    res.json({ today });
  } catch (err) {
    console.error('Site today views failed:', err);
    res.status(500).json({ error: 'Failed to load today views' });
  }
});

app.get(
  '/api/news/:id/performance',
  requireAdmin,
  requireArticleUuid,
  async (req, res) => {
    try {
      const stats = await getArticlePerformance(req.params.id);
      if (!stats) {
        return res.status(404).json({ error: 'Article not found' });
      }
      res.json(stats);
    } catch (err) {
      console.error('Article performance failed:', err);
      res.status(500).json({ error: 'Failed to load performance' });
    }
  }
);

app.get(
  '/api/news/:id',
  requireArticleUuid,
  viewRateLimit,
  async (req, res) => {
    try {
      const row = await fetchArticleWithComments({
        column: 'id',
        value: req.params.id,
      });
      if (!row) {
        return res.status(404).json({ error: 'Article not found' });
      }
      res.json(mapArticle(row));
    } catch (err) {
      console.error('Get article failed:', err);
      res.status(500).json({ error: 'Failed to load article' });
    }
  }
);

/** Report time spent reading; used with views to auto-set Trending. */
app.post(
  '/api/news/:id/engagement',
  requireArticleUuid,
  engagementRateLimit,
  async (req, res) => {
    if (!isSupabaseConfigured()) {
      return res.status(503).json({ error: 'Database not configured.' });
    }
  try {
    let seconds = Math.min(
      120,
      Math.max(0, Math.floor(Number(req.body?.seconds) || 0))
    );
    seconds = consumeEngagementBudget(req, seconds);
    if (seconds < 1) {
      return res.json({ ok: true, added: 0 });
    }

    const db = getSupabaseAdmin();
    const { data: current, error: findError } = await db
      .from('articles')
      .select('id, read_seconds')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) {
      if (/read_seconds/i.test(findError.message)) {
        console.error(
          'Reading time requires migration 003_read_engagement.sql:',
          findError.message
        );
        await recomputeTrendingFlags();
        return res.status(503).json({
          error:
            'Reading-time tracking needs DB migration 003_read_engagement.sql',
        });
      }
      throw findError;
    }
    if (!current) {
    return res.status(404).json({ error: 'Article not found' });
    }

    const nextSeconds = (current.read_seconds || 0) + seconds;
    const { error: updateError } = await db
      .from('articles')
      .update({ read_seconds: nextSeconds })
      .eq('id', current.id);

    if (updateError) {
      if (/read_seconds/i.test(updateError.message)) {
        console.error(
          'Reading time requires migration 003_read_engagement.sql:',
          updateError.message
        );
        await recomputeTrendingFlags();
        return res.status(503).json({
          error:
            'Reading-time tracking needs DB migration 003_read_engagement.sql',
        });
      }
      throw updateError;
    }

    await recomputeTrendingFlags();
    res.json({ ok: true, added: seconds, readSeconds: nextSeconds });
  } catch (err) {
    console.error('Engagement update failed:', err);
    res.status(500).json({ error: 'Failed to record reading time' });
  }
});

app.post('/api/news', requireAdmin, writeRateLimit, async (req, res) => {
  try {
  const data = req.body;
    const title = clampText(data.title, LIMITS.title, '');
    const content = clampText(data.content, LIMITS.content, '');
    if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

    const subtitle = clampText(data.subtitle, LIMITS.subtitle, '');
    const category = clampText(data.category, LIMITS.category, 'Politics') || 'Politics';
    const tags = Array.isArray(data.tags)
      ? sanitizeTags(data.tags, LIMITS.tags)
      : generateTagsFromText(
          [title, subtitle, content].filter(Boolean).join('\n'),
          category
        );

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

    if (flags.isFeatured) {
      await clearOtherFeatured();
    }

    const finalSlug = await ensureUniqueSlug(title);
    const author = buildAuthorFromName(
      clampText(data.authorName, LIMITS.authorName, 'GenZ TV Editorial') ||
        'GenZ TV Editorial'
    );

    const insert = {
      title,
      subtitle,
    slug: finalSlug,
      category,
      author,
      read_time: readTimeFromContent(content),
      image_url: sanitizeMediaUrl(data.imageUrl) || '',
      image_caption: clampText(data.imageCaption, LIMITS.imageCaption, ''),
      content,
      summary_bullets:
        Array.isArray(data.summaryBullets) && data.summaryBullets.length > 0
      ? data.summaryBullets
              .map((b: unknown) => clampText(b, 200, ''))
              .filter(Boolean)
              .slice(0, 8)
      : [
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
    const refreshed = await fetchArticleWithComments({
      column: 'id',
      value: (created as ArticleRow).id,
    });
    res
      .status(201)
      .json(mapArticle((refreshed || created) as ArticleRow));
  } catch (err) {
    console.error('Create article failed:', err);
    res.status(500).json({ error: 'Failed to create article' });
  }
});

app.put('/api/news/:id', requireAdmin, requireArticleUuid, writeRateLimit, async (req, res) => {
  try {
    const db = getSupabaseAdmin();
    const { data: current, error: findError } = await db
      .from('articles')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) throw findError;
    if (!current) {
    return res.status(404).json({ error: 'Article not found' });
  }

    const data = req.body || {};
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
      {
        isUpdate: true,
        currentlyFeatured: current.is_featured,
      }
    );
    const isBreaking =
      data.isTopNews !== undefined
        ? Boolean(data.isTopNews)
        : data.isBreaking !== undefined
          ? Boolean(data.isBreaking)
          : flags.isBreaking;

    if (flags.isFeatured) {
      await clearOtherFeatured(current.id);
    }

    const author = data.authorName
      ? buildAuthorFromName(
          clampText(data.authorName, LIMITS.authorName, current.author?.name || 'Staff'),
          current.author?.role || 'Staff Writer'
        )
      : current.author;

    const patch = {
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
    };

    const { data: updated, error } = await db
      .from('articles')
      .update(patch)
      .eq('id', current.id)
      .select('*, comments(*)')
      .single();

    if (error) throw error;
    await recomputeTrendingFlags();
    const refreshed = await fetchArticleWithComments({
      column: 'id',
      value: current.id,
    });
    res.json(mapArticle((refreshed || updated) as ArticleRow));
  } catch (err) {
    console.error('Update article failed:', err);
    res.status(500).json({ error: 'Failed to update article' });
  }
});

app.delete('/api/news/:id', requireAdmin, requireArticleUuid, writeRateLimit, async (req, res) => {
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('articles')
      .delete()
      .eq('id', req.params.id)
      .select('id');

    if (error) throw error;
    if (!data?.length) {
    return res.status(404).json({ error: 'Article not found' });
    }
    await recomputeTrendingFlags();
    res.json({ success: true });
  } catch (err) {
    console.error('Delete article failed:', err);
    res.status(500).json({ error: 'Failed to delete article' });
  }
});

app.post(
  '/api/news/:id/like',
  requireArticleUuid,
  likeRateLimit,
  async (req, res) => {
    if (!isSupabaseConfigured()) {
      return res.status(503).json({ error: 'Database not configured.' });
    }
  try {
    const db = getSupabaseAdmin();
    const { data: article, error } = await db
      .from('articles')
      .select('id, likes')
      .eq('id', req.params.id)
      .maybeSingle();
    if (error) throw error;
  if (!article) {
    return res.status(404).json({ error: 'Article not found' });
  }
    const likes = (article.likes || 0) + 1;
    const { error: updateError } = await db
      .from('articles')
      .update({ likes })
      .eq('id', article.id);
    if (updateError) throw updateError;
    invalidateNewsCache();
    res.json({ likes });
  } catch (err) {
    console.error('Like failed:', err);
    res.status(500).json({ error: 'Failed to like article' });
  }
});

app.post(
  '/api/news/:id/comment',
  requireArticleUuid,
  commentRateLimit,
  async (req, res) => {
    if (!isSupabaseConfigured()) {
      return res.status(503).json({ error: 'Database not configured.' });
    }
  try {
    const author = clampText(
      req.body?.author || 'GenZ Reader',
      LIMITS.commentAuthor,
      'GenZ Reader'
    );
    const text = clampText(req.body?.text, LIMITS.commentBody, '');
    if (!text) {
      return res.status(400).json({ error: 'Comment text is required' });
    }

    const db = getSupabaseAdmin();
    const { data: article } = await db
      .from('articles')
      .select('id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    const { data: comment, error } = await db
      .from('comments')
      .insert({
        article_id: article.id,
        author,
        body: text,
        likes: 0,
      })
      .select('*')
      .single();

    if (error) throw error;
    res.status(201).json({
      id: comment.id,
      author: comment.author,
      text: comment.body,
      createdAt: comment.created_at,
      likes: comment.likes,
    });
  } catch (err) {
    console.error('Comment failed:', err);
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

// SEO
function sendXml(res: express.Response, body: string) {
  res
    .type('application/xml; charset=utf-8')
    .set('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600')
    .send(body);
}

async function sitemapCategories(): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];
  const { data: settingsRow } = await getSupabaseAdmin()
    .from('site_settings')
    .select('categories')
    .eq('id', 'default')
    .maybeSingle();
  return Array.isArray(settingsRow?.categories)
    ? settingsRow.categories.map(String).filter(Boolean)
    : [];
}

app.get('/robots.txt', (req, res) => {
  res
    .type('text/plain; charset=utf-8')
    .set('Cache-Control', 'public, max-age=3600')
    .send(robotsTxt(publicOrigin(req)));
});

app.get(['/sitemap.xml', '/api/sitemap.xml'], async (req, res) => {
  try {
    const origin = publicOrigin(req);
    const rows = await listArticleRows({});
    const latest = rows[0]?.updated_at || rows[0]?.published_at || null;
    sendXml(res, sitemapIndexXml(origin, latest));
  } catch (err) {
    console.error('Sitemap index failed:', err);
    res.status(500).send('Sitemap unavailable');
  }
});

app.get(['/sitemap-pages.xml', '/api/sitemap-pages.xml'], async (req, res) => {
  try {
    sendXml(res, sitemapPagesXml(publicOrigin(req), await sitemapCategories()));
  } catch (err) {
    console.error('Pages sitemap failed:', err);
    res.status(500).send('Sitemap unavailable');
  }
});

app.get(['/sitemap-articles.xml', '/api/sitemap-articles.xml'], async (req, res) => {
  try {
    sendXml(res, sitemapArticlesXml(publicOrigin(req), await listArticleRows({})));
  } catch (err) {
    console.error('Articles sitemap failed:', err);
    res.status(500).send('Sitemap unavailable');
  }
});

app.get(['/sitemap-news.xml', '/api/sitemap-news.xml'], async (req, res) => {
  try {
    sendXml(res, sitemapNewsXml(publicOrigin(req), await listArticleRows({})));
  } catch (err) {
    console.error('News sitemap failed:', err);
    res.status(500).send('Sitemap unavailable');
  }
});

app.get('/api/og-image', async (req, res) => {
  try {
    const { default: handler } = await import('./api/og-image');
    await handler(req, res);
  } catch (err) {
    console.error('og-image failed:', err);
    if (res.headersSent) return;
    res.redirect(302, `${publicOrigin(req)}/og-default.png`);
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

async function startServer() {
  if (isSupabaseConfigured()) {
    getSupabasePublishable();
    getSupabaseAdmin();
  } else {
    console.warn(
      '[GenZ TV News Server] Supabase env vars not configured — running without database until SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY are set.'
    );
  }

  app.use(async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const pathname = String(req.path || '');
    if (!/^\/article\//i.test(pathname)) return next();
    if (!isShareCrawler(req.get('user-agent'))) return next();
    try {
      const article = await fetchShareArticle(pathname);
      if (!article) {
        res.status(404);
        res.set('X-Robots-Tag', 'noindex, nofollow');
        res.type('html').send(
          `<!doctype html><html lang="en-KE"><head><meta charset="UTF-8"/><title>Story not found</title><meta name="robots" content="noindex, nofollow"/></head><body><p>This story is no longer available.</p></body></html>`
        );
        return;
      }
      await handleSharePreview(req, res);
    } catch (err) {
      console.error('Share preview failed:', err);
      next();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const host = process.env.HOST || '0.0.0.0';
  const displayHost = host === '0.0.0.0' || host === '::' ? 'localhost' : host;
  app.listen(PORT, host, () => {
    console.log(`[GenZ TV News Server] Listening on http://${displayHost}:${PORT}`);
  });
}

if (!isVercel) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
