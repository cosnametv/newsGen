import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { isValidSupabaseKey, isValidSupabaseUrl } from '../utils/supabaseUrl';

function envValue(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return '';
}

function requireEnv(...names: string[]): string {
  const value = envValue(...names);
  if (!value) {
    throw new Error(
      `Missing ${names[0]}. Add it to .env (SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY).`
    );
  }
  return value;
}

/** True when real (non-placeholder) Supabase env vars are set to initialize server clients. */
export function isSupabaseConfigured(): boolean {
  const url = envValue('SUPABASE_URL', 'VITE_SUPABASE_URL');
  const publishable = envValue('SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY');
  const secret = envValue('SUPABASE_SECRET_KEY');
  return (
    isValidSupabaseUrl(url) &&
    (isValidSupabaseKey(publishable) || isValidSupabaseKey(secret))
  );
}

let publishableClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

/** Publishable-key client — validate JWTs / public reads. */
export function getSupabasePublishable(): SupabaseClient {
  if (!publishableClient) {
    publishableClient = createClient(
      requireEnv('SUPABASE_URL', 'VITE_SUPABASE_URL'),
      requireEnv('SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY'),
      {
        auth: { persistSession: false, autoRefreshToken: false },
      }
    );
  }
  return publishableClient;
}

/** Secret-key client — server writes, storage uploads (bypasses RLS). */
export function getSupabaseAdmin(): SupabaseClient {
  if (!adminClient) {
    adminClient = createClient(
      requireEnv('SUPABASE_URL', 'VITE_SUPABASE_URL'),
      requireEnv(
        'SUPABASE_SECRET_KEY',
        'SUPABASE_PUBLISHABLE_KEY',
        'VITE_SUPABASE_PUBLISHABLE_KEY'
      ),
      {
        auth: { persistSession: false, autoRefreshToken: false },
      }
    );
  }
  return adminClient;
}

export function getBearerToken(req: {
  headers: {
    authorization?: string | string[];
    Authorization?: string | string[];
  };
}): string | null {
  const raw = req.headers.authorization ?? req.headers.Authorization;
  const header = Array.isArray(raw) ? raw[0] : raw;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}
