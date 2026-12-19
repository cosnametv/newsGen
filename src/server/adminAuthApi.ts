import {
  getBearerToken,
  getSupabaseAdmin,
  getSupabasePublishable,
} from './supabase';
import { clampText } from './security';
import { getStaffRecord } from './adminRoster';
import { handleStudioStaffAction } from './staffAccounts';
import { handleForgotPassword, handleResetPassword } from './passwordReset';

export type HttpResult = {
  status: number;
  body: Record<string, unknown>;
};

export type NodeApiRequest = {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
};

export type NodeApiResponse = {
  status: (code: number) => NodeApiResponse;
  json: (body: unknown) => void;
};

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX = 8;

function headerValue(
  headers: NodeApiRequest['headers'],
  name: string
): string {
  const raw = headers[name] ?? headers[name.toLowerCase()];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return String(value || '').trim();
}

export function clientIpFromHeaders(headers: NodeApiRequest['headers']): string {
  const forwarded = headerValue(headers, 'x-forwarded-for').split(',')[0];
  return forwarded || headerValue(headers, 'x-real-ip') || 'unknown';
}

function readBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body) as unknown;
      return parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') return body as Record<string, unknown>;
  return {};
}

function friendlyAuthError(message?: string) {
  const raw = (message || '').toLowerCase();
  if (raw.includes('invalid login') || raw.includes('invalid credentials')) {
    return 'Invalid email or password.';
  }
  if (raw.includes('email not confirmed')) {
    return 'Email is not confirmed. Confirm the account in Authentication.';
  }
  if (raw.includes('too many requests')) {
    return 'Too many login attempts. Wait a moment and try again.';
  }
  return 'Invalid email or password.';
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

export async function handleAdminLogin(
  input: { email?: unknown; username?: unknown; password?: unknown },
  ip = 'unknown'
): Promise<HttpResult> {
  const email = clampText(
    String(input.email || input.username || '').toLowerCase(),
    120,
    ''
  );
  const password = String(input.password || '');

  if (!email || !password) {
    return {
      status: 400,
      body: { error: 'Email and password are required.' },
    };
  }

  if (!email.includes('@') || password.length > 200) {
    return {
      status: 400,
      body: {
        error: 'Use your staff email address (for example admin@genztv.news).',
      },
    };
  }

  if (!allowLoginAttempt(ip, email)) {
    return {
      status: 429,
      body: { error: 'Too many login attempts. Try again in 15 minutes.' },
    };
  }

  try {
    const { data, error } = await getSupabasePublishable().auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session?.access_token || !data.user) {
      return {
        status: 401,
        body: { error: friendlyAuthError(error?.message) },
      };
    }

    const profile = await getStaffRecord(data.user.id);
    if (!profile) {
      try {
        await getSupabaseAdmin().auth.admin.signOut(
          data.session.access_token,
          'global'
        );
      } catch {
        /* ignore */
      }
      return { status: 401, body: { error: 'Invalid email or password.' } };
    }

    return {
      status: 200,
      body: {
        ok: true,
        token: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
        user: { id: data.user.id, email: data.user.email },
        profile,
      },
    };
  } catch (err) {
    console.error('Login failed:', err);
    return {
      status: 500,
      body: { error: 'Login failed. Check database configuration.' },
    };
  }
}

export async function handleAdminForgotPassword(
  input: { email?: unknown },
  ip = 'unknown'
): Promise<HttpResult> {
  const email = clampText(String(input.email || '').toLowerCase(), 120, '');
  if (!allowLoginAttempt(ip, email || 'reset')) {
    return {
      status: 429,
      body: { error: 'Too many reset attempts. Try again in 15 minutes.' },
    };
  }
  return handleForgotPassword(email);
}

export async function handleAdminResetPassword(
  input: { email?: unknown; code?: unknown; password?: unknown },
  ip = 'unknown'
): Promise<HttpResult> {
  const email = clampText(String(input.email || '').toLowerCase(), 120, '');
  if (!allowLoginAttempt(ip, `reset:${email || 'unknown'}`)) {
    return {
      status: 429,
      body: { error: 'Too many reset attempts. Try again in 15 minutes.' },
    };
  }
  return handleResetPassword(input);
}

export async function handleAdminLogout(
  authorizationHeader?: string | string[]
): Promise<HttpResult> {
  try {
    const token = getBearerToken({
      headers: { authorization: authorizationHeader },
    });
    if (token) {
      await getSupabaseAdmin().auth.admin.signOut(token, 'global');
    }
  } catch (err) {
    console.error('Logout revoke failed:', err);
  }
  return { status: 200, body: { ok: true } };
}

export async function handleAdminSession(
  authorizationHeader?: string | string[]
): Promise<HttpResult> {
  try {
    const token = getBearerToken({
      headers: { authorization: authorizationHeader },
    });
    if (!token) return { status: 200, body: { authenticated: false } };
    const { data, error } = await getSupabasePublishable().auth.getUser(token);
    const profile =
      !error && data.user ? await getStaffRecord(data.user.id) : null;
    return {
      status: 200,
      body: { authenticated: Boolean(profile), profile },
    };
  } catch {
    return { status: 200, body: { authenticated: false } };
  }
}

export async function handleAdminStudioAction(
  authorizationHeader: string | string[] | undefined,
  payload: Record<string, unknown>
): Promise<HttpResult> {
  const token = getBearerToken({
    headers: { authorization: authorizationHeader },
  });
  if (!token) {
    return { status: 401, body: { error: 'Unauthorized. Please sign in.' } };
  }
  const { data, error } = await getSupabasePublishable().auth.getUser(token);
  const profile =
    !error && data.user ? await getStaffRecord(data.user.id) : null;
  if (!profile) {
    return { status: 401, body: { error: 'Unauthorized. Please sign in.' } };
  }
  return handleStudioStaffAction(profile, payload);
}

export async function runAdminAuthFunction(
  req: NodeApiRequest,
  res: NodeApiResponse,
  action: 'login' | 'logout' | 'session'
) {
  if (action === 'login' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (action === 'logout' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (action === 'session' && req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = req.headers.authorization ?? req.headers.Authorization;
  let result: HttpResult;
  if (action === 'login') {
    result = await handleAdminLogin(readBody(req.body), clientIpFromHeaders(req.headers));
  } else if (action === 'logout') {
    result = await handleAdminLogout(auth);
  } else {
    result = await handleAdminSession(auth);
  }
  return res.status(result.status).json(result.body);
}
