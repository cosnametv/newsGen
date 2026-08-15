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

  let payload: Record<string, unknown> = {};
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  const action = String(payload.action || 'login').toLowerCase();

  try {
    if (action === 'logout') return await handleLogout(req, origin);
    if (action === 'session') return await handleSession(req, origin);
    return await handleLogin(req, origin, payload);
  } catch (err) {
    console.error('admin-auth failed:', err);
    return json(origin, 500, {
      error: 'Login failed. Check database configuration.',
    });
  }
});
