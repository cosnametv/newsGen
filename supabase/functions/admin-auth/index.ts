/**
 * Publishing Studio auth.
 *
 * Flow: user → this function → Supabase Auth (password) → admin_auth table → token
 *
 * Deploy:
 *   supabase functions deploy admin-auth
 *   supabase secrets set APP_URL=https://www.genztvnews.co.ke
 *   supabase secrets set RESEND_API_KEY=re_...
 *   supabase secrets set RESEND_FROM="GenZ TV News <hello@genztvnews.co.ke>"
 */
import { createClient } from 'npm:@supabase/supabase-js@2.112.2';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX = 8;
const RESET_CODE_TTL_MS = 15 * 60 * 1000;
const RESET_MAX_ATTEMPTS = 5;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const resetAttempts = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_ORIGINS = [
  'https://www.genztvnews.co.ke',
  'https://genztvnews.co.ke',
  'http://localhost:3000'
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
    Deno.env.get('SUPABASE_SECRET_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

type StaffProfile = {
  userId: string;
  email: string;
  displayName: string;
  role: 'admin' | 'editor';
  isActive: boolean;
  mustChangePassword: boolean;
};

function displayNameFromEmail(email: string): string {
  const local = String(email || '').split('@')[0] || 'Editor';
  return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function mapStaff(row: Record<string, unknown> | null): StaffProfile | null {
  if (!row) return null;
  const userId = String(row.user_id || '');
  const email = String(row.email || '').toLowerCase();
  if (!userId) return null;
  const name = String(row.display_name || '').trim();
  return {
    userId,
    email,
    displayName: name || displayNameFromEmail(email),
    role: row.role === 'editor' ? 'editor' : 'admin',
    isActive: row.is_active !== false,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

async function getStaff(userId?: string | null): Promise<StaffProfile | null> {
  if (!userId) return null;
  const { data, error } = await getService()
    .from('admin_auth')
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) {
    console.error('admin_auth lookup failed:', error.message);
    return null;
  }
  return mapStaff((data || null) as Record<string, unknown> | null);
}

async function getStaffByEmail(email?: string | null): Promise<StaffProfile | null> {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) return null;
  const { data, error } = await getService()
    .from('admin_auth')
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .eq('is_active', true)
    .ilike('email', normalized)
    .maybeSingle();
  if (error) {
    console.error('admin_auth email lookup failed:', error.message);
    return null;
  }
  return mapStaff((data || null) as Record<string, unknown> | null);
}

async function listStaff(): Promise<StaffProfile[]> {
  const { data, error } = await getService()
    .from('admin_auth')
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .eq('is_active', true)
    .order('display_name', { ascending: true });
  if (error) throw error;
  return (data || [])
    .map((row) => mapStaff(row as Record<string, unknown>))
    .filter(Boolean) as StaffProfile[];
}

async function isRegisteredAdmin(userId?: string | null): Promise<boolean> {
  return Boolean(await getStaff(userId));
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

function allowResetAttempt(ip: string, email: string): boolean {
  const key = `reset:${ip}:${email || 'unknown'}`;
  const now = Date.now();
  const row = resetAttempts.get(key);
  if (!row || now > row.resetAt) {
    resetAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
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

function getPublishable() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '',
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

  const { data, error } = await getPublishable().auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session?.access_token || !data.user) {
    return json(origin, 401, { error: friendlyAuthError(error?.message) });
  }

  const profile = await getStaff(data.user.id);
  if (!profile) {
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
    profile,
  });
}

const GENERIC_RESET_SENT =
  'If that email is a staff account, a 6-digit code is on the way.';

function sixDigitCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1_000_000).padStart(6, '0');
}

async function hashResetCode(userId: string, code: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${userId}:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hashesEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

async function sendResetCodeEmail(
  staff: StaffProfile,
  code: string
): Promise<boolean> {
  const key = (Deno.env.get('RESEND_API_KEY') || '').trim();
  if (!key) {
    console.error('RESEND_API_KEY is not set; staff reset email not sent.');
    return false;
  }
  const from =
    (Deno.env.get('RESEND_FROM') || '').trim() ||
    'GenZ TV News <hello@genztvnews.co.ke>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [staff.email],
      subject: 'Your Publishing Studio reset code',
      text:
        `Hi ${staff.displayName},\n\n` +
        `Your GenZ TV News Publishing Studio password reset code is ${code}.\n\n` +
        `It expires in 15 minutes. If you did not request this, you can ignore this email.\n`,
      html:
        `<p>Hi ${staff.displayName},</p>` +
        `<p>Your <strong>Publishing Studio</strong> password reset code is:</p>` +
        `<p style="font-size:28px;letter-spacing:6px;font-weight:800">${code}</p>` +
        `<p>It expires in 15 minutes. If you did not request this, ignore this email.</p>`,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error('Resend failed:', res.status, detail.slice(0, 300));
  }
  return res.ok;
}

async function clearReset(userId: string) {
  await getService()
    .from('admin_auth')
    .update({
      reset_code_hash: null,
      reset_expires_at: null,
      reset_attempts: 0,
    })
    .eq('user_id', userId);
}

async function handleForgotPassword(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const email = clampText(String(payload.email || '').toLowerCase(), 120, '');
  if (!email || !email.includes('@')) {
    return json(origin, 400, { error: 'Enter your staff email address.' });
  }
  if (!allowResetAttempt(clientIp(req), email)) {
    return json(origin, 429, {
      error: 'Too many reset attempts. Try again in 15 minutes.',
    });
  }

  const staff = await getStaffByEmail(email);
  if (!staff || (staff.role !== 'admin' && staff.role !== 'editor')) {
    return json(origin, 200, { ok: true, message: GENERIC_RESET_SENT });
  }

  const code = sixDigitCode();
  const { error } = await getService()
    .from('admin_auth')
    .update({
      reset_code_hash: await hashResetCode(staff.userId, code),
      reset_expires_at: new Date(Date.now() + RESET_CODE_TTL_MS).toISOString(),
      reset_attempts: 0,
    })
    .eq('user_id', staff.userId);
  if (error) {
    console.error('reset code store failed:', error.message);
    return json(origin, 500, { error: 'Could not start password reset.' });
  }

  const sent = await sendResetCodeEmail(staff, code);
  if (!sent) {
    await clearReset(staff.userId);
    return json(origin, 500, {
      error: 'Could not send the reset code. Try again later.',
    });
  }

  return json(origin, 200, { ok: true, message: GENERIC_RESET_SENT });
}

async function handleResetPassword(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const email = clampText(String(payload.email || '').toLowerCase(), 120, '');
  const code = String(payload.code || '').replace(/\s+/g, '');
  const password = String(payload.password || payload.newPassword || '');

  if (!email.includes('@')) {
    return json(origin, 400, { error: 'Enter your staff email address.' });
  }
  if (!/^\d{6}$/.test(code)) {
    return json(origin, 400, {
      error: 'Enter the 6-digit code from your email.',
    });
  }
  if (password.length < 8 || password.length > 200) {
    return json(origin, 400, { error: 'Password must be 8–200 characters.' });
  }
  if (!allowResetAttempt(clientIp(req), email)) {
    return json(origin, 429, {
      error: 'Too many reset attempts. Try again in 15 minutes.',
    });
  }

  const staff = await getStaffByEmail(email);
  if (!staff || (staff.role !== 'admin' && staff.role !== 'editor')) {
    return json(origin, 401, { error: 'Invalid or expired code.' });
  }

  const { data, error } = await getService()
    .from('admin_auth')
    .select('reset_code_hash, reset_expires_at, reset_attempts')
    .eq('user_id', staff.userId)
    .maybeSingle();
  if (error || !data?.reset_code_hash || !data.reset_expires_at) {
    return json(origin, 401, { error: 'Invalid or expired code.' });
  }

  const attempts = Number(data.reset_attempts) || 0;
  if (attempts >= RESET_MAX_ATTEMPTS) {
    await clearReset(staff.userId);
    return json(origin, 401, { error: 'Invalid or expired code.' });
  }

  const expires = new Date(String(data.reset_expires_at)).getTime();
  if (!Number.isFinite(expires) || expires < Date.now()) {
    await clearReset(staff.userId);
    return json(origin, 401, { error: 'Invalid or expired code.' });
  }

  const actual = await hashResetCode(staff.userId, code);
  if (!hashesEqual(String(data.reset_code_hash), actual)) {
    await getService()
      .from('admin_auth')
      .update({ reset_attempts: attempts + 1 })
      .eq('user_id', staff.userId);
    return json(origin, 401, { error: 'Invalid or expired code.' });
  }

  const db = getService();
  const { error: updateError } = await db.auth.admin.updateUserById(staff.userId, {
    password,
  });
  if (updateError) {
    return json(origin, 400, {
      error: updateError.message || 'Could not update password.',
    });
  }

  await db
    .from('admin_auth')
    .update({
      must_change_password: false,
      reset_code_hash: null,
      reset_expires_at: null,
      reset_attempts: 0,
    })
    .eq('user_id', staff.userId);

  return json(origin, 200, { ok: true });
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
    const { data, error } = await getPublishable().auth.getUser(token);
    const profile =
      !error && data.user ? await getStaff(data.user.id) : null;
    return json(origin, 200, {
      authenticated: Boolean(profile),
      profile,
    });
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
  const { data, error } = await getPublishable().auth.getUser(token);
  const profile =
    !error && data.user ? await getStaff(data.user.id) : null;
  if (!profile) {
    return {
      ok: false as const,
      response: json(origin, 401, { error: 'Unauthorized. Please sign in.' }),
    };
  }
  return { ok: true as const, userId: profile.userId, profile };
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
  if (staff.profile.role !== 'admin') {
    return json(origin, 403, { error: 'Only admins can change site settings.' });
  }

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
  const { data: current } = await db
    .from('articles')
    .select('id, author')
    .eq('id', id)
    .maybeSingle();
  if (!current) return json(origin, 404, { error: 'Article not found.' });
  if (staff.profile.role === 'editor') {
    const byline = String((current.author as { name?: string } | null)?.name || '');
    if (byline.toLowerCase() !== staff.profile.displayName.toLowerCase()) {
      return json(origin, 403, { error: 'You can only delete your own articles.' });
    }
  }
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
  if (staff.profile.role === 'editor') {
    const byline = String((current.author as { name?: string } | null)?.name || '');
    if (byline.toLowerCase() !== staff.profile.displayName.toLowerCase()) {
      return json(origin, 403, { error: 'You can only edit your own articles.' });
    }
  }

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
    staff.profile.role === 'editor'
      ? staff.profile.displayName
      : articleData.authorName || current.author?.name || 'GenZ TV Editorial',
    80,
    staff.profile.displayName || 'GenZ TV Editorial'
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
        role:
          staff.profile.role === 'editor'
            ? 'Editor'
            : current.author?.role || 'Staff Writer',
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
  const authorName = clampText(
    staff.profile.role === 'editor'
      ? staff.profile.displayName
      : articleData.authorName,
    80,
    staff.profile.displayName || 'GenZ TV Editorial'
  );
  const { data: created, error } = await getService()
    .from('articles')
    .insert({
      title,
      subtitle: clampText(articleData.subtitle, 500, ''),
      slug,
      category: clampText(articleData.category, 60, 'Politics') || 'Politics',
      author: {
        name: authorName || staff.profile.displayName || 'GenZ TV Editorial',
        avatar: '',
        role: staff.profile.role === 'editor' ? 'Editor' : 'Staff Writer',
      },
      read_time: readTimeFromContent(content),
      image_url: String(articleData.imageUrl || ''),
      image_caption: clampText(articleData.imageCaption, 300, ''),
      content,
      summary_bullets: [
        'Breaking news report published on GenZ TV News.',
        'Read full analysis and community discussions below.',
      ],
      views: 0,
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

async function findAuthUserIdByEmail(email: string): Promise<string | null> {
  const admin = getService();
  let page = 1;
  const perPage = 200;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const found = data.users.find((u) => (u.email || '').toLowerCase() === email);
    if (found) return found.id;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

async function syncAuthorNames(authors: string[], defaultAuthor?: string) {
  const names = [...new Set(authors.map((n) => n.trim()).filter(Boolean))];
  if (names.length === 0) return;
  const db = getService();
  const { data: current } = await db
    .from('site_settings')
    .select('categories, default_author')
    .eq('id', 'default')
    .maybeSingle();
  const categories = Array.isArray(current?.categories)
    ? current.categories
    : ['Politics', 'Business', 'Tech & AI', 'Sports', 'Global'];
  const nextDefault =
    defaultAuthor && names.includes(defaultAuthor)
      ? defaultAuthor
      : names.includes(String(current?.default_author || ''))
        ? String(current?.default_author)
        : names[0];
  await db.from('site_settings').upsert({
    id: 'default',
    authors: names,
    default_author: nextDefault,
    categories,
  });
}

async function handleListStaff(
  req: Request,
  origin: string
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;
  if (staff.profile.role !== 'admin') {
    return json(origin, 403, { error: 'Only admins can manage editors.' });
  }
  return json(origin, 200, { ok: true, staff: await listStaff() });
}

async function handleCreateEditor(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const actor = await requireStaff(req, origin);
  if (!actor.ok) return actor.response;
  if (actor.profile.role !== 'admin') {
    return json(origin, 403, { error: 'Only admins can add editors.' });
  }

  const displayName = clampText(payload.displayName || payload.name, 80, '');
  const email = clampText(String(payload.email || '').toLowerCase(), 120, '');
  const password = String(payload.password || '');
  if (!displayName) return json(origin, 400, { error: 'Author name is required.' });
  if (!email.includes('@')) return json(origin, 400, { error: 'A valid email is required.' });
  if (password.length < 8 || password.length > 200) {
    return json(origin, 400, { error: 'Password must be 8–200 characters.' });
  }

  const db = getService();
  const { data: existing } = await db
    .from('admin_auth')
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .eq('email', email)
    .maybeSingle();
  if (existing?.is_active) {
    return json(origin, 409, { error: 'That email already has a studio login.' });
  }

  let userId = existing?.user_id || (await findAuthUserIdByEmail(email));
  if (!userId) {
    const created = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName, role: 'editor' },
    });
    if (created.error || !created.data.user) {
      return json(origin, 400, {
        error: created.error?.message || 'Could not create the editor login.',
      });
    }
    userId = created.data.user.id;
  } else {
    const updated = await db.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName, role: 'editor' },
    });
    if (updated.error) {
      return json(origin, 400, {
        error: updated.error.message || 'Could not update the editor login.',
      });
    }
  }

  const { data: saved, error } = await db
    .from('admin_auth')
    .upsert(
      {
        user_id: userId,
        email,
        role: 'editor',
        is_active: true,
        display_name: displayName,
        must_change_password: true,
      },
      { onConflict: 'user_id' }
    )
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .single();
  if (error || !saved) {
    return json(origin, 500, { error: error?.message || 'Could not save editor.' });
  }

  const staff = await listStaff();
  await syncAuthorNames(
    staff.map((s) => s.displayName),
    displayName
  );
  return json(origin, 200, {
    ok: true,
    editor: mapStaff(saved as Record<string, unknown>),
    staff,
    authors: staff.map((s) => s.displayName),
  });
}

async function handleDeleteEditor(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const actor = await requireStaff(req, origin);
  if (!actor.ok) return actor.response;
  if (actor.profile.role !== 'admin') {
    return json(origin, 403, { error: 'Only admins can remove editors.' });
  }
  const userId = String(payload.userId || payload.id || '').trim();
  if (!userId) return json(origin, 400, { error: 'Editor id is required.' });
  if (userId === actor.profile.userId) {
    return json(origin, 400, { error: 'You cannot remove your own login.' });
  }
  const target = await getStaff(userId);
  if (!target) return json(origin, 404, { error: 'Editor not found.' });
  if (target.role === 'admin') {
    return json(origin, 403, { error: 'Admin accounts cannot be removed here.' });
  }
  const { error } = await getService()
    .from('admin_auth')
    .update({ is_active: false, must_change_password: false })
    .eq('user_id', userId);
  if (error) return json(origin, 500, { error: error.message });
  const staff = await listStaff();
  if (staff.length > 0) {
    await syncAuthorNames(staff.map((s) => s.displayName));
  }
  return json(origin, 200, {
    ok: true,
    staff,
    authors: staff.map((s) => s.displayName),
  });
}

async function handleChangePassword(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const actor = await requireStaff(req, origin);
  if (!actor.ok) return actor.response;
  const password = String(payload.password || payload.newPassword || '');
  if (password.length < 8 || password.length > 200) {
    return json(origin, 400, { error: 'Password must be 8–200 characters.' });
  }
  const db = getService();
  const { error } = await db.auth.admin.updateUserById(actor.profile.userId, {
    password,
  });
  if (error) {
    return json(origin, 400, { error: error.message || 'Could not change password.' });
  }
  const { error: flagError } = await db
    .from('admin_auth')
    .update({ must_change_password: false })
    .eq('user_id', actor.profile.userId);
  if (flagError) {
    console.error('must_change_password update failed:', flagError.message);
  }
  const profile = await getStaff(actor.profile.userId);
  return json(origin, 200, { ok: true, profile });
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
  if (file.size > 100 * 1024 * 1024) {
    return json(origin, 400, { error: 'File is too large. Videos max 100MB, images max 20MB.' });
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
    cacheControl: '31536000',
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

function mediaPathFromPayload(payload: Record<string, unknown>): string | null {
  const direct = String(payload.path || '').trim();
  if (direct && !direct.includes('..')) return direct.replace(/^\/+/, '');
  const raw = String(payload.url || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    const match = parsed.pathname.match(
      /\/storage\/v1\/object\/(?:public|sign|authenticated)\/media\/(.+)$/i
    );
    if (!match?.[1]) return null;
    const path = decodeURIComponent(match[1]);
    if (!path || path.includes('..')) return null;
    return path;
  } catch {
    return null;
  }
}

async function handleDeleteMedia(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;
  const path = mediaPathFromPayload(payload);
  if (!path) return json(origin, 400, { error: 'Missing media path.' });
  const { error } = await getService().storage.from('media').remove([path]);
  if (error) return json(origin, 500, { error: error.message });
  return json(origin, 200, { ok: true, path });
}

function nairobiDateISO(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addCalendarDays(iso: string, delta: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + delta));
  return next.toISOString().slice(0, 10);
}

function mondayOfWeek(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const dow = utc.getUTCDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  return addCalendarDays(iso, offset);
}

async function handleGetPerformance(
  req: Request,
  origin: string,
  payload: Record<string, unknown>
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;
  const id = String(payload.articleId || payload.id || '');
  if (!isUuid(id)) return json(origin, 400, { error: 'Invalid article.' });

  const { data: article, error } = await getService()
    .from('articles')
    .select('id, title, views, published_at')
    .eq('id', id)
    .maybeSingle();
  if (error) return json(origin, 500, { error: error.message });
  if (!article) return json(origin, 404, { error: 'Article not found' });

  const today = nairobiDateISO();
  const yesterday = addCalendarDays(today, -1);
  // Rolling last 7 calendar days (today plus previous 6 days)
  const weekStart = addCalendarDays(today, -6);
  const fromDay = weekStart;

  let dayRows: Array<{ day: string; views: number }> = [];
  const daily = await getService()
    .from('article_view_days')
    .select('day, views')
    .eq('article_id', id)
    .gte('day', fromDay);
  if (!daily.error) {
    dayRows = (daily.data || []) as Array<{ day: string; views: number }>;
  }

  const byDay = new Map(
    dayRows.map((row) => [String(row.day || '').slice(0, 10), Number(row.views) || 0])
  );
  const thisWeek = dayRows
    .filter((row) => {
      const key = String(row.day || '').slice(0, 10);
      return key >= weekStart && key <= today;
    })
    .reduce((sum, row) => sum + (Number(row.views) || 0), 0);

  return json(origin, 200, {
    ok: true,
    title: article.title,
    publishedAt: article.published_at,
    today: byDay.get(today) || 0,
    yesterday: byDay.get(yesterday) || 0,
    thisWeek,
    sincePublished: article.views || 0,
  });
}

async function handleGetTodayViews(
  req: Request,
  origin: string
): Promise<Response> {
  const staff = await requireStaff(req, origin);
  if (!staff.ok) return staff.response;

  const today = nairobiDateISO();
  const { data, error } = await getService()
    .from('article_view_days')
    .select('views')
    .eq('day', today);
  if (error) return json(origin, 500, { error: error.message });

  const total = (data || []).reduce(
    (sum: number, row: { views?: number }) => sum + (Number(row.views) || 0),
    0
  );
  return json(origin, 200, { ok: true, today: total });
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
    if (action === 'forgot-password') {
      return await handleForgotPassword(req, origin, payload);
    }
    if (action === 'reset-password') {
      return await handleResetPassword(req, origin, payload);
    }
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
    if (action === 'delete-media') {
      return await handleDeleteMedia(req, origin, payload);
    }
    if (action === 'get-performance') {
      return await handleGetPerformance(req, origin, payload);
    }
    if (action === 'get-today-views') {
      return await handleGetTodayViews(req, origin);
    }
    if (action === 'list-staff') {
      return await handleListStaff(req, origin);
    }
    if (action === 'create-editor') {
      return await handleCreateEditor(req, origin, payload);
    }
    if (action === 'delete-editor') {
      return await handleDeleteEditor(req, origin, payload);
    }
    if (action === 'change-password') {
      return await handleChangePassword(req, origin, payload);
    }
    return json(origin, 400, { error: 'Unknown action' });
  } catch (err) {
    console.error('admin-auth failed:', err);
    return json(origin, 500, {
      error: 'Studio request failed. Check database configuration.',
    });
  }
});
