import { stampCopyrightLogo } from './mediaWatermark';

const TOKEN_KEY = 'genztv_admin_token';
const REFRESH_KEY = 'genztv_admin_refresh';
const PROFILE_KEY = 'genztv_staff_profile';

export type StaffRole = 'admin' | 'editor';

export type StaffProfile = {
  userId: string;
  email: string;
  displayName: string;
  role: StaffRole;
  mustChangePassword: boolean;
};

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function getRefreshToken(): string | null {
  try {
    return sessionStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string, refreshToken?: string | null) {
  sessionStorage.setItem(TOKEN_KEY, token);
  if (refreshToken) sessionStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearAdminToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
  sessionStorage.removeItem(PROFILE_KEY);
}

export function getStaffProfile(): StaffProfile | null {
  try {
    const raw = sessionStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffProfile;
    if (!parsed?.userId || !parsed.displayName || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setStaffProfile(profile: StaffProfile) {
  sessionStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

function readProfile(data: Record<string, unknown>): StaffProfile | null {
  const raw = (data.profile || data.user) as Record<string, unknown> | undefined;
  if (!raw || typeof raw !== 'object') return null;
  const userId = String(raw.userId || raw.id || '');
  const displayName = String(raw.displayName || '').trim();
  const email = String(raw.email || '').trim();
  const role: StaffRole = raw.role === 'editor' ? 'editor' : 'admin';
  if (!userId) return null;
  return {
    userId,
    email,
    displayName: displayName || email.split('@')[0] || 'Editor',
    role,
    mustChangePassword: Boolean(raw.mustChangePassword),
  };
}

function jwtExpMs(token: string): number | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const padded = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(padded);
    const payload = JSON.parse(json) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function supabasePublicConfig(): { url: string; anon: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const anon = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !anon) return null;
  return { url, anon };
}

/** Refresh the staff access token if it is expired or about to expire. */
export async function ensureFreshAdminToken(force = false): Promise<string | null> {
  const token = getAdminToken();
  if (!token) return null;
  const exp = jwtExpMs(token);
  const stillValid = exp != null && exp - 90_000 > Date.now();
  const refreshToken = getRefreshToken();
  if (stillValid && !(force && refreshToken)) return token;

  const cfg = supabasePublicConfig();
  if (!refreshToken || !cfg) {
    if (!stillValid) clearAdminToken();
    return stillValid ? token : null;
  }

  try {
    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(cfg.url, cfg.anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (error || !data.session?.access_token) {
      clearAdminToken();
      return null;
    }
    setAdminToken(data.session.access_token, data.session.refresh_token);
    return data.session.access_token;
  } catch {
    clearAdminToken();
    return null;
  }
}

export function adminAuthHeaders(): HeadersInit {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function edgeAuthConfig(): { url: string; anon: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const anon = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !anon) return null;
  return { url: `${url}/functions/v1/admin-auth`, anon };
}

function localAuthPath(action: 'login' | 'logout' | 'session' | 'studio') {
  if (action === 'login') return '/api/admin/login';
  if (action === 'logout') return '/api/admin/logout';
  if (action === 'studio') return '/api/admin/studio';
  return '/api/admin/session';
}

function loginErrorFromResult(
  result: { ok: boolean; status: number; data: Record<string, unknown> }
): string {
  const fromServer = String(result.data.error || '').trim();
  if (result.status === 404 || result.status === 502 || result.status === 503) {
    return 'Publishing Studio auth is not available. Deploy the admin-auth Edge Function, or sign in on the local server.';
  }
  if (result.status === 403) {
    return fromServer || 'This site is not allowed to use Publishing Studio auth.';
  }
  if (result.status === 429) {
    return fromServer || 'Too many login attempts. Try again in 15 minutes.';
  }
  return fromServer || 'Invalid email or password.';
}

async function parseAuthResponse(
  res: Response
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, data };
}

async function fetchLocalAuth(
  action: 'login' | 'logout' | 'session',
  options: { body?: Record<string, unknown>; token?: string | null }
) {
  return fetch(localAuthPath(action), {
    method: action === 'session' ? 'GET' : 'POST',
    headers: {
      ...(action === 'login' ? { 'Content-Type': 'application/json' } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: action === 'login' ? JSON.stringify(options.body || {}) : undefined,
  });
}

async function studioAuthRequest(
  action: 'login' | 'logout' | 'session',
  options: { body?: Record<string, unknown>; token?: string | null } = {}
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const edge = edgeAuthConfig();

  if (edge) {
    try {
      const res = await fetch(edge.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: edge.anon,
          Authorization: `Bearer ${options.token || edge.anon}`,
        },
        body: JSON.stringify({ action, ...(options.body || {}) }),
      });
      if (res.status !== 404 && res.status !== 502 && res.status !== 503) {
        return parseAuthResponse(res);
      }
    } catch {
      // Function not deployed / blocked — try same-origin Express next
    }
  }

  const local = await fetchLocalAuth(action, options);
  return parseAuthResponse(local);
}

/** Sign in with email + password via the Supabase Edge Function (admin-auth). */
export async function loginAdmin(
  email: string,
  password: string
): Promise<{ ok: true; profile: StaffProfile | null } | { ok: false; error: string }> {
  try {
    const result = await studioAuthRequest('login', {
      body: { email, password },
    });
    if (!result.ok) {
      return { ok: false, error: loginErrorFromResult(result) };
    }
    const token = String(result.data.token || '');
    if (!token) {
      return { ok: false, error: 'Login failed. No session returned.' };
    }
    setAdminToken(token, String(result.data.refreshToken || ''));
    const profile = readProfile(result.data);
    if (profile) setStaffProfile(profile);
    return { ok: true, profile };
  } catch {
    return { ok: false, error: 'Could not reach the server. Try again.' };
  }
}

export async function logoutAdmin() {
  const token = getAdminToken();
  try {
    if (token) {
      await studioAuthRequest('logout', { token });
    }
  } catch {
    // Ignore network errors on logout
  } finally {
    clearAdminToken();
  }
}

export async function validateAdminSession(): Promise<StaffProfile | null> {
  const token = await ensureFreshAdminToken();
  if (!token) return null;
  try {
    const result = await studioAuthRequest('session', { token });
    const profile = readProfile(result.data);
    if (!result.ok || !result.data.authenticated || !profile) {
      clearAdminToken();
      return null;
    }
    setStaffProfile(profile);
    return profile;
  } catch {
    return null;
  }
}

export async function studioStaffAction(
  action: string,
  body: Record<string, unknown> = {}
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const token = await ensureFreshAdminToken();
  if (!token) {
    return { ok: false, status: 401, data: { error: 'Session expired. Sign in again.' } };
  }

  const edge = edgeAuthConfig();
  if (edge) {
    try {
      const res = await fetch(edge.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: edge.anon,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, ...body }),
      });
      if (res.status !== 404 && res.status !== 502 && res.status !== 503) {
        const parsed = await parseAuthResponse(res);
        if (parsed.ok || !/unknown action/i.test(String(parsed.data.error || ''))) {
          return parsed;
        }
      }
    } catch {
      // Function not deployed — try same-origin next
    }
  }

  const local = await fetch(localAuthPath('studio'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, ...body }),
  });
  return parseAuthResponse(local);
}

function mediaMeta(file: File, fileName: string, url: string) {
  const name = fileName || file.name;
  const title = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return {
    ok: true as const,
    url,
    type: (file.type.startsWith('video/') ? 'video' : 'image') as 'image' | 'video',
    fileName: name,
    title,
  };
}

function uploadErrorMessage(raw: string): string {
  if (/exp/i.test(raw) && /claim|timestamp/i.test(raw)) {
    return 'Session expired. Sign out and sign in again, then upload the image.';
  }
  if (/row-level security|violates row-level/i.test(raw)) {
    return 'Could not save the file. Deploy the admin-auth function, then sign in again.';
  }
  return raw || 'Upload failed.';
}

/** Upload image/video to database storage via the API. */
export async function uploadAdminMedia(
  file: File
): Promise<
  | { ok: true; url: string; type: 'image' | 'video'; fileName: string; title: string }
  | { ok: false; error: string }
> {
  try {
    const token = await ensureFreshAdminToken(true);
    if (!token) {
      return {
        ok: false,
        error: 'Session expired. Sign out and sign in again, then upload the image.',
      };
    }

    const stamped = await stampCopyrightLogo(file);
    file = stamped;

    const edge = edgeAuthConfig();
    const cfg = supabasePublicConfig();
    if (edge && cfg) {
      const form = new FormData();
      form.append('file', file, file.name);
      form.append('fileName', file.name);
      form.append('action', 'upload-media');
      const uploadRes = await fetch(edge.url, {
        method: 'POST',
        headers: {
          apikey: edge.anon,
          Authorization: `Bearer ${token}`,
        },
        body: form,
      });
      const uploaded = (await uploadRes.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        fileName?: string;
        type?: string;
        error?: string;
      };
      if (uploadRes.ok && uploaded.url) {
        return mediaMeta(file, uploaded.fileName || file.name, uploaded.url);
      }
      if (
        uploaded.error &&
        !/email and password|unknown action|invalid upload/i.test(uploaded.error)
      ) {
        return { ok: false, error: uploadErrorMessage(uploaded.error) };
      }

      const signRes = await fetch(edge.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: edge.anon,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'sign-upload', fileName: file.name }),
      });
      const signed = (await signRes.json().catch(() => ({}))) as {
        ok?: boolean;
        path?: string;
        token?: string;
        signedUrl?: string;
        error?: string;
      };
      if (signRes.ok && signed.signedUrl && signed.path) {
        const put = await fetch(signed.signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        });
        if (!put.ok) {
          const putText = await put.text().catch(() => '');
          return { ok: false, error: uploadErrorMessage(putText || 'Upload failed.') };
        }
        const { createClient } = await import('@supabase/supabase-js');
        const client = createClient(cfg.url, cfg.anon, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data } = client.storage.from('media').getPublicUrl(signed.path);
        return mediaMeta(file, file.name, data.publicUrl);
      }
      if (signed.error && !/email and password|unknown action/i.test(signed.error)) {
        return { ok: false, error: uploadErrorMessage(signed.error) };
      }
    }

    return {
      ok: false,
      error: 'Could not save the file. Deploy the admin-auth function, then sign in again.',
    };
  } catch {
    return { ok: false, error: 'Could not upload media. Try again.' };
  }
}
