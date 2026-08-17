/**
 * Publishing Studio auth.
 *
 * Flow: user → this function → Supabase Auth (password) → admin_auth table → token
 *
 * Deploy:
 *   supabase functions deploy admin-auth
 *   supabase secrets set APP_URL=https://www.genztvnews.co.ke
 */
import { createClient } from 'npm:@supabase/supabase-js@2.112.2';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX = 8;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_ORIGINS = [
  'https://www.genztvnews.co.ke',
  'https://genztvnews.co.ke',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

function allowedOrigins(): string[] {
  const extra = [Deno.env.get('ALLOWED_ORIGINS') || '', Deno.env.get('APP_URL') || '']
    .join(',')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return [...new Set([...extra, ...DEFAULT_ORIGINS])];
}

function requestOrigin(req: Request): string | null {
  const origin = req.headers.get('origin');
  if (origin) return origin.replace(/\/+$/, '');
  return null;
}

function originAllowed(origin: string | null): origin is string {
  if (!origin) return false;
  return allowedOrigins().includes(origin);
}

function corsHeaders(origin: string): HeadersInit {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function json(
  origin: string,
  status: number,
  body: Record<string, unknown>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      'Content-Type': 'application/json',
    },
  });
}

function getService() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

async function isRegisteredAdmin(userId?: string | null): Promise<boolean> {
  if (!userId) return false;
  const { data, error } = await getService()
    .from('admin_auth')
    .select('id')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) {
    console.error('admin_auth lookup failed:', error.message);
    return false;
  }
  return Boolean(data);
}

function clampText(value: unknown, max: number, fallback = ''): string {
  const text = String(value ?? fallback)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (!text) return fallback;
  return text.slice(0, max);
}

function bearerToken(req: Request): string | null {
  const header = req.headers.get('authorization') || '';
  if (!header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function clientIp(req: Request): string {
  const forwarded = (req.headers.get('x-forwarded-for') || '').split(',')[0];
  return forwarded.trim() || req.headers.get('x-real-ip') || 'unknown';
}

function allowLoginAttempt(ip: string, email: string): boolean {
  const key = `${ip}:${email || 'unknown'}`;
  const now = Date.now();
  const row = loginAttempts.get(key);
  if (!row || now > row.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (row.count >= LOGIN_MAX) return false;
  row.count += 1;
  return true;
}

function friendlyAuthError(message?: string) {
  const raw = (message || '').toLowerCase();
  if (raw.includes('invalid login') || raw.includes('invalid credentials')) {
    return 'Invalid email or password.';
  }
  if (raw.includes('email not confirmed')) {
    return 'Email is not confirmed. Confirm the account in the database.';
  }
  if (raw.includes('too many requests')) {
    return 'Too many login attempts. Wait a moment and try again.';
  }
  return 'Invalid email or password.';
}

function getAnon() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

async function handleLogin(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const email = clampText(
    String(payload.email || payload.username || '').toLowerCase(),
    120,
    ''
  );
  const password = String(payload.password || '');

  if (!email || !password) {
    return json(origin, 400, { error: 'Email and password are required.' });
  }
  if (!email.includes('@') || password.length > 200) {
    return json(origin, 400, {
      error: 'Use your staff email address (for example admin@genztv.news).',
    });
  }

  if (!allowLoginAttempt(clientIp(req), email)) {
    return json(origin, 429, {
      error: 'Too many login attempts. Try again in 15 minutes.',
    });
  }

  const { data, error } = await getAnon().auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session?.access_token || !data.user) {
    return json(origin, 401, { error: friendlyAuthError(error?.message) });
  }

  if (!(await isRegisteredAdmin(data.user.id))) {
    try {
      await getService().auth.admin.signOut(data.session.access_token, 'global');
    } catch {
      /* ignore */
    }
    return json(origin, 401, { error: 'Invalid email or password.' });
  }

  return json(origin, 200, {
    ok: true,
    token: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresAt: data.session.expires_at,
    user: { id: data.user.id, email: data.user.email },
  });
}

async function handleLogout(req: Request, origin: string): Promise<Response> {
  const token = bearerToken(req);
  try {
    if (token) {
      await getService().auth.admin.signOut(token, 'global');
    }
  } catch (err) {
    console.error('Logout revoke failed:', err);
  }
  return json(origin, 200, { ok: true });
}

async function handleSession(req: Request, origin: string): Promise<Response> {
  const token = bearerToken(req);
  if (!token) return json(origin, 200, { authenticated: false });
  try {
    const { data, error } = await getAnon().auth.getUser(token);
    const ok = Boolean(
      !error && data.user && (await isRegisteredAdmin(data.user.id))
    );
    return json(origin, 200, { authenticated: ok });
  } catch {
    return json(origin, 200, { authenticated: false });
  }
}

async function requireStaff(req: Request, origin: string) {
  const token = bearerToken(req);
  if (!token) {
    return {
      ok: false as const,
      response: json(origin, 401, { error: 'Unauthorized. Please sign in.' }),
    };
  }
  const { data, error } = await getAnon().auth.getUser(token);
  if (error || !data.user || !(await isRegisteredAdmin(data.user.id))) {
    return {
      ok: false as const,
      response: json(origin, 401, { error: 'Unauthorized. Please sign in.' }),
    };
  }
  return { ok: true as const, userId: data.user.id };
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function mapArticleRow(row: Record<string, unknown>) {
  const author = (row.author || {}) as { name?: string; avatar?: string; role?: string };
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle || '',
    slug: row.slug,
    category: row.category,
    author: {
      name: author.name || 'GenZ TV Editorial',
      avatar: author.avatar || '',
      role: author.role || 'Staff Writer',
    },
    publishedAt: row.published_at,
    updatedAt: row.updated_at || row.published_at,
    readTime: row.read_time,
    imageUrl: row.image_url || '',
    imageCaption: row.image_caption || '',
    content: row.content || '',
    summaryBullets: row.summary_bullets || [],
    views: row.views ?? 0,
    likes: row.likes ?? 0,
    isTrending: Boolean(row.is_trending),
    isBreaking: Boolean(row.is_breaking),
    isFeatured: Boolean(row.is_featured),
    tags: row.tags || [],
    videoUrl: row.video_url || undefined,
    comments: [],
  };
}

function readTimeFromContent(content: string): string {
  const words = String(content || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} ${mins === 1 ? 'min' : 'mins'} read`;
}

async function handleSaveSettings(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;

  const authors = Array.isArray(payload.authors)
    ? payload.authors
        .map((a) => clampText(a, 60, ''))
        .filter(Boolean)
        .slice(0, 40)
    : [];
  const categories = Array.isArray(payload.categories)
    ? payload.categories
        .map((c) => clampText(c, 60, ''))
        .filter(Boolean)
        .slice(0, 40)
    : [];
  const defaultAuthor = clampText(
    payload.defaultAuthor || authors[0] || '',
    60,
    authors[0] || ''
  );
  if (authors.length === 0 || categories.length === 0) {
    return json(origin, 400, { error: 'Authors and categories are required.' });
  }

  const { data, error } = await getService()
    .from('site_settings')
    .upsert({
      id: 'default',
      authors,
      default_author: authors.includes(defaultAuthor)
        ? defaultAuthor
        : authors[0],
      categories,
    })
    .select('*')
    .single();
  if (error) {
    console.error('save-settings failed:', error.message);
    return json(origin, 500, { error: error.message });
  }
  return json(origin, 200, {
    ok: true,
    authors: data.authors,
    defaultAuthor: data.default_author,
    categories: data.categories,
  });
}

async function handleDeleteArticle(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;
  const id = String(payload.id || '').trim();
  if (!isUuid(id)) return json(origin, 400, { error: 'Invalid article id.' });

  const db = getService();
  await db.from('comments').delete().eq('article_id', id);
  const { data, error } = await db.from('articles').delete().eq('id', id).select('id');
  if (error) {
    console.error('delete-article failed:', error.message);
    return json(origin, 500, { error: error.message });
  }
  if (!data?.length) return json(origin, 404, { error: 'Article not found.' });
  return json(origin, 200, { ok: true, id });
}

async function handleUpdateArticle(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;
  const id = String(payload.id || '').trim();
  if (!isUuid(id)) return json(origin, 400, { error: 'Invalid article id.' });
  const articleData = (payload.article || {}) as Record<string, unknown>;
  const db = getService();
  const { data: current, error: findError } = await db
    .from('articles')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (findError) return json(origin, 500, { error: findError.message });
  if (!current) return json(origin, 404, { error: 'Article not found.' });

  const title = clampText(articleData.title || current.title, 200, current.title);
  const subtitle = clampText(
    articleData.subtitle ?? current.subtitle,
    500,
    current.subtitle || ''
  );
  const category =
    clampText(articleData.category || current.category, 60, current.category) ||
    current.category;
  const content = clampText(
    articleData.content || current.content,
    200000,
    current.content
  );
  const authorName = clampText(
    articleData.authorName || current.author?.name || 'GenZ TV Editorial',
    80,
    'GenZ TV Editorial'
  );

  const { data: updated, error } = await db
    .from('articles')
    .update({
      title,
      subtitle,
      category,
      content,
      image_url:
        articleData.imageUrl !== undefined
          ? String(articleData.imageUrl || current.image_url)
          : current.image_url,
      image_caption:
        articleData.imageCaption !== undefined
          ? clampText(articleData.imageCaption, 300, '')
          : current.image_caption,
      video_url:
        articleData.videoUrl !== undefined
          ? String(articleData.videoUrl || '') || null
          : current.video_url,
      is_breaking:
        articleData.isTopNews !== undefined
          ? Boolean(articleData.isTopNews)
          : current.is_breaking,
      tags: Array.isArray(articleData.tags) ? articleData.tags : current.tags,
      author: {
        name: authorName,
        avatar: current.author?.avatar || '',
        role: current.author?.role || 'Staff Writer',
      },
      read_time: readTimeFromContent(content),
    })
    .eq('id', id)
    .select('*')
    .single();
  if (error) return json(origin, 500, { error: error.message });
  return json(origin, 200, { ok: true, article: mapArticleRow(updated) });
}

async function handleCreateArticle(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;
  const articleData = (payload.article || payload) as Record<string, unknown>;
  const title = clampText(articleData.title, 200, '');
  const content = clampText(articleData.content, 200000, '');
  if (!title || !content) {
    return json(origin, 400, { error: 'Title and content are required' });
  }
  const code = crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 7)
    .join('-');
  const slug = `/article/${words || 'article'}-${code}`;
  const authorName = clampText(articleData.authorName, 80, 'GenZ TV Editorial');
  const { data: created, error } = await getService()
    .from('articles')
    .insert({
      title,
      subtitle: clampText(articleData.subtitle, 500, ''),
      slug,
      category: clampText(articleData.category, 60, 'Politics') || 'Politics',
      author: { name: authorName || 'GenZ TV Editorial', avatar: '', role: 'Staff Writer' },
      read_time: readTimeFromContent(content),
      image_url: String(articleData.imageUrl || ''),
      image_caption: clampText(articleData.imageCaption, 300, ''),
      content,
      summary_bullets: [
        'Breaking news report published on GenZ TV News.',
        'Read full analysis and community discussions below.',
      ],
      views: 1,
      likes: 0,
      is_trending: false,
      is_breaking: Boolean(articleData.isTopNews || articleData.isBreaking),
      is_featured: false,
      tags: Array.isArray(articleData.tags) ? articleData.tags : [],
      video_url: String(articleData.videoUrl || '') || null,
      published_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error) return json(origin, 500, { error: error.message });
  return json(origin, 200, { ok: true, article: mapArticleRow(created) });
}

function mediaObjectPath(fileName: string): string {
  const ext =
    (fileName.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') ||
    'bin';
  return `articles/${Date.now()}-${crypto.randomUUID()}.${ext}`;
}

async function handleSignUpload(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;
  const fileName = clampText(payload.fileName, 180, 'upload.bin');
  const objectPath = mediaObjectPath(fileName);
  const { data, error } = await getService()
    .storage.from('media')
    .createSignedUploadUrl(objectPath);
  if (error || !data?.path || !data.token) {
    return json(origin, 500, { error: error?.message || 'Could not create upload URL.' });
  }
  return json(origin, 200, {
    ok: true,
    path: data.path,
    token: data.token,
    signedUrl: data.signedUrl,
  });
}

/** Service-role upload. Browser storage inserts are blocked by RLS. */
async function handleUploadMedia(req: Request, origin: string): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json(origin, 400, { error: 'Invalid upload.' });
  }
  const file = form.get('file');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return json(origin, 400, { error: 'Choose an image or video file.' });
  }
  if (file.size < 1) {
    return json(origin, 400, { error: 'Choose an image or video file.' });
  }
  if (file.size > 8 * 1024 * 1024) {
    return json(origin, 400, { error: 'File is too large. Max size is 8MB.' });
  }
  const fileName = clampText(
    ('name' in file && typeof file.name === 'string' ? file.name : '') ||
      String(form.get('fileName') || ''),
    180,
    'upload.bin'
  );
  const objectPath = mediaObjectPath(fileName);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error } = await getService().storage.from('media').upload(objectPath, bytes, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) return json(origin, 500, { error: error.message });
  const { data } = getService().storage.from('media').getPublicUrl(objectPath);
  return json(origin, 200, {
    ok: true,
    url: data.publicUrl,
    path: objectPath,
    fileName,
    type: (file.type || '').startsWith('video/') ? 'video' : 'image',
  });
}

Deno.serve(async (req) => {
  const origin = requestOrigin(req);
  if (!originAllowed(origin)) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(origin) });
  }

  if (req.method !== 'POST') {
    return json(origin, 405, { error: 'Method not allowed' });
  }

  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    try {
      return await handleUploadMedia(req, origin);
    } catch (err) {
      console.error('admin-auth upload failed:', err);
      return json(origin, 500, {
        error: 'Studio request failed. Check database configuration.',
      });
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  const action = String(payload.action || '').toLowerCase();

  try {
    if (action === 'login' || !action) return await handleLogin(req, origin, payload);
    if (action === 'logout') return await handleLogout(req, origin);
    if (action === 'session') return await handleSession(req, origin);
    if (action === 'save-settings') {
      return await handleSaveSettings(req, origin, payload);
    }
    if (action === 'delete-article') {
      return await handleDeleteArticle(req, origin, payload);
    }
    if (action === 'update-article') {
      return await handleUpdateArticle(req, origin, payload);
    }
    if (action === 'create-article') {
      return await handleCreateArticle(req, origin, payload);
    }
    if (action === 'sign-upload') {
      return await handleSignUpload(req, origin, payload);
    }
    return json(origin, 400, { error: 'Unknown action' });
  } catch (err) {
    console.error('admin-auth failed:', err);
    return json(origin, 500, {
      error: 'Studio request failed. Check database configuration.',
    });
  }
});
