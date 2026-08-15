const TOKEN_KEY = 'genztv_admin_token';

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAdminToken() {
  sessionStorage.removeItem(TOKEN_KEY);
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

function localAuthPath(action: 'login' | 'logout' | 'session') {
  if (action === 'login') return '/api/admin/login';
  if (action === 'logout') return '/api/admin/logout';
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
): Promise<{ ok: true } | { ok: false; error: string }> {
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
    setAdminToken(token);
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

export async function validateAdminSession(): Promise<boolean> {
  const token = getAdminToken();
  if (!token) return false;
  try {
    const result = await studioAuthRequest('session', { token });
    if (!result.ok || !result.data.authenticated) {
      clearAdminToken();
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Upload image/video to database storage via the API. */
export async function uploadAdminMedia(
  file: File
): Promise<
  | { ok: true; url: string; type: 'image' | 'video'; fileName: string; title: string }
  | { ok: false; error: string }
> {
  try {
    const { studioSupabase } = await import('./studioClient');
    const db = studioSupabase();
    if (db) {
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const objectPath = `articles/${Date.now()}-${crypto.randomUUID()}.${ext || 'bin'}`;
      const { error } = await db.storage.from('media').upload(objectPath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || undefined,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      const { data } = db.storage.from('media').getPublicUrl(objectPath);
      const fileName = file.name || objectPath;
      const title = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      return {
        ok: true,
        url: data.publicUrl,
        type: file.type.startsWith('video/') ? 'video' : 'image',
        fileName,
        title,
      };
    }
    const form = new FormData();
    form.append('file', file, file.name);
    if (file.name) {
      form.append('fileName', file.name);
    }
    const res = await fetch('/api/admin/media', {
      method: 'POST',
      headers: { ...adminAuthHeaders() },
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || 'Upload failed.' };
    }
    const fileName = String(data.fileName || file.name || '');
    const title = String(
      data.title ||
        fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
    );
    return {
      ok: true,
      url: data.url,
      type: data.type === 'video' ? 'video' : 'image',
      fileName,
      title,
    };
  } catch {
    return { ok: false, error: 'Could not upload media. Try again.' };
  }
}
