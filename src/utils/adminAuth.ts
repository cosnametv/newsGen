import { stampCopyrightLogo } from './mediaWatermark';
import { isValidSupabaseKey, isValidSupabaseUrl } from './supabaseUrl';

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

const memorySessionFallback = new Map<string, string>();

function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key) ?? memorySessionFallback.get(key) ?? null;
  } catch {
    return memorySessionFallback.get(key) ?? null;
  }
}

function writeSession(key: string, value: string): void {
  memorySessionFallback.set(key, value);
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Private browsing or blocked storage (iOS/WebView) — keep in memory
  }
}

function removeSession(key: string): void {
  memorySessionFallback.delete(key);
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Private browsing or blocked storage — ignore
  }
}

export function getAdminToken(): string | null {
  return readSession(TOKEN_KEY);
}

function getRefreshToken(): string | null {
  return readSession(REFRESH_KEY);
}

export function setAdminToken(token: string, refreshToken?: string | null) {
  writeSession(TOKEN_KEY, token);
  if (refreshToken) writeSession(REFRESH_KEY, refreshToken);
}

export function clearAdminToken() {
  removeSession(TOKEN_KEY);
  removeSession(REFRESH_KEY);
  removeSession(PROFILE_KEY);
}

export function getStaffProfile(): StaffProfile | null {
  try {
    const raw = readSession(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffProfile;
    if (!parsed?.userId || !parsed.displayName || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setStaffProfile(profile: StaffProfile) {
  try {
    writeSession(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore serialization error
  }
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
    let padded = part.replace(/-/g, '+').replace(/_/g, '/');
    while (padded.length % 4 !== 0) padded += '=';
    const json = atob(padded);
    const payload = JSON.parse(json) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function supabasePublicConfig(): { url: string; publishableKey: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const publishableKey = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!isValidSupabaseUrl(url) || !isValidSupabaseKey(publishableKey)) return null;
  return { url, publishableKey };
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
    const client = createClient(cfg.url, cfg.publishableKey, {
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

function edgeAuthConfig(): { url: string; publishableKey: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const publishableKey = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!isValidSupabaseUrl(url) || !isValidSupabaseKey(publishableKey)) return null;
  return { url: `${url}/functions/v1/admin-auth`, publishableKey };
}

function localAuthPath(
  action: 'login' | 'logout' | 'session' | 'studio' | 'forgot-password' | 'reset-password'
) {
  if (action === 'login') return '/api/admin/login';
  if (action === 'logout') return '/api/admin/logout';
  if (action === 'studio') return '/api/admin/studio';
  if (action === 'forgot-password') return '/api/admin/forgot-password';
  if (action === 'reset-password') return '/api/admin/reset-password';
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
  action: 'login' | 'logout' | 'session' | 'forgot-password' | 'reset-password',
  options: { body?: Record<string, unknown>; token?: string | null }
) {
  const isGet = action === 'session';
  return fetch(localAuthPath(action), {
    method: isGet ? 'GET' : 'POST',
    headers: {
      ...(!isGet ? { 'Content-Type': 'application/json' } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: isGet ? undefined : JSON.stringify(options.body || {}),
  });
}

async function studioAuthRequest(
  action: 'login' | 'logout' | 'session' | 'forgot-password' | 'reset-password',
  options: { body?: Record<string, unknown>; token?: string | null } = {}
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const edge = edgeAuthConfig();

  if (edge) {
    try {
      const res = await fetch(edge.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: edge.publishableKey,
          Authorization: `Bearer ${options.token || edge.publishableKey}`,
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

export async function requestPasswordReset(
  email: string
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const result = await studioAuthRequest('forgot-password', {
      body: { email },
    });
    if (!result.ok) {
      const fromServer = String(result.data.error || '').trim();
      if (result.status === 429) {
        return {
          ok: false,
          error: fromServer || 'Too many reset attempts. Try again in 15 minutes.',
        };
      }
      if (result.status === 404 || result.status === 502 || result.status === 503) {
        return {
          ok: false,
          error:
            fromServer ||
            'Could not send the reset code. Deploy admin-auth with RESEND_API_KEY, or try again.',
        };
      }
      return { ok: false, error: fromServer || 'Could not send the reset code.' };
    }
    return {
      ok: true,
      message:
        String(result.data.message || '').trim() ||
        'If that email is a staff account, a 6-digit code is on the way.',
    };
  } catch {
    return { ok: false, error: 'Could not reach the server. Try again.' };
  }
}

export async function resetPasswordWithCode(
  email: string,
  code: string,
  password: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const result = await studioAuthRequest('reset-password', {
      body: { email, code, password },
    });
    if (!result.ok) {
      return {
        ok: false,
        error: String(result.data.error || '').trim() || 'Could not reset password.',
      };
    }
    return { ok: true };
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
          apikey: edge.publishableKey,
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
  if (/too large|maximum size|payload|entity too large|413|file_size_limit/i.test(raw)) {
    return 'File is too large. Images max 20MB, videos max 100MB.';
  }
  return raw || 'Upload failed.';
}

function parseJson(text: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function xhrSend(options: {
  url: string;
  method: string;
  headers?: Record<string, string>;
  body: XMLHttpRequestBodyInit;
  onProgress?: (percent: number) => void;
}): Promise<{ ok: boolean; status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(options.method, options.url);
    for (const [key, value] of Object.entries(options.headers || {})) {
      xhr.setRequestHeader(key, value);
    }
    xhr.upload.onprogress = (event) => {
      if (!options.onProgress) return;
      if (event.lengthComputable && event.total > 0) {
        const sent = Math.round((event.loaded / event.total) * 100);
        options.onProgress(Math.min(99, sent));
        return;
      }
      if (event.loaded > 0) options.onProgress(50);
    };
    xhr.onload = () => {
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        text: String(xhr.responseText || ''),
      });
    };
    xhr.onerror = () => reject(new Error('Network error'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));
    xhr.send(options.body);
  });
}

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_MEDIA_BYTES = MAX_VIDEO_BYTES;

function isVideoUpload(file: File): boolean {
  return (
    file.type.startsWith('video/') ||
    /\.(mp4|m4v|mov|webm|ogv|ogg|avi|mkv|3gp|3g2)$/i.test(file.name)
  );
}

function tooLargeError(file?: File): { ok: false; error: string } {
  if (file && isVideoUpload(file)) {
    return { ok: false, error: 'Video is too large. Max size is 100MB.' };
  }
  return { ok: false, error: 'Image is too large. Max size is 20MB.' };
}

/** Upload image/video to database storage via the API. */
export async function uploadAdminMedia(
  file: File,
  onProgress?: (percent: number) => void
): Promise<
  | { ok: true; url: string; type: 'image' | 'video'; fileName: string; title: string }
  | { ok: false; error: string }
> {
  const report = (percent: number) => {
    onProgress?.(Math.max(0, Math.min(99, Math.round(percent))));
  };

  if (file.size > (isVideoUpload(file) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
    return tooLargeError(file);
  }

  try {
    const token = await ensureFreshAdminToken(true);
    if (!token) {
      return {
        ok: false,
        error: 'Session expired. Sign out and sign in again, then upload the image.',
      };
    }

    report(1);
    const stamped = await stampCopyrightLogo(file);
    file = stamped;
    if (file.size > (isVideoUpload(file) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
      return tooLargeError(file);
    }
    report(12);

    const edge = edgeAuthConfig();
    const cfg = supabasePublicConfig();
    if (edge && cfg) {
      const signRes = await fetch(edge.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: edge.publishableKey,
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
        const put = await xhrSend({
          url: signed.signedUrl,
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
          onProgress: (pct) => report(12 + pct * 0.87),
        });
        if (!put.ok) {
          return { ok: false, error: uploadErrorMessage(put.text || 'Upload failed.') };
        }
        const { createClient } = await import('@supabase/supabase-js');
        const client = createClient(cfg.url, cfg.publishableKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data } = client.storage.from('media').getPublicUrl(signed.path);
        onProgress?.(100);
        return mediaMeta(file, file.name, data.publicUrl);
      }
      if (signed.error && !/email and password|unknown action/i.test(signed.error)) {
        return { ok: false, error: uploadErrorMessage(signed.error) };
      }

      const form = new FormData();
      form.append('file', file, file.name);
      form.append('fileName', file.name);
      form.append('action', 'upload-media');
      const uploadRes = await xhrSend({
        url: edge.url,
        method: 'POST',
        headers: {
          apikey: edge.publishableKey,
          Authorization: `Bearer ${token}`,
        },
        body: form,
        onProgress: (pct) => report(12 + pct * 0.87),
      });
      const uploaded = parseJson(uploadRes.text) as {
        ok?: boolean;
        url?: string;
        fileName?: string;
        type?: string;
        error?: string;
      };
      if (uploadRes.ok && uploaded.url) {
        onProgress?.(100);
        return mediaMeta(file, uploaded.fileName || file.name, uploaded.url);
      }
      if (uploaded.error) {
        return { ok: false, error: uploadErrorMessage(uploaded.error) };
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

export function mediaObjectPathFromUrl(url: string): string | null {
  const raw = String(url || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw, 'https://www.genztvnews.co.ke');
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

/** Remove a hero image/video from database storage. */
export async function deleteAdminMedia(url: string): Promise<boolean> {
  const path = mediaObjectPathFromUrl(url);
  if (!path) return false;
  const token = await ensureFreshAdminToken(true);
  const edge = edgeAuthConfig();
  if (!token || !edge) return false;
  try {
    const res = await fetch(edge.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: edge.publishableKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'delete-media', path, url }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
