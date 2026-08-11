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

/** Sign in with email + password (via Express). */
export async function loginAdmin(
  email: string,
  password: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || 'Invalid email or password.',
      };
    }
    if (!data.token) {
      return { ok: false, error: 'Login failed. No session returned.' };
    }
    setAdminToken(data.token);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not reach the server. Try again.' };
  }
}

export async function logoutAdmin() {
  const token = getAdminToken();
  try {
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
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
    const res = await fetch('/api/admin/session', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!data.authenticated) {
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
