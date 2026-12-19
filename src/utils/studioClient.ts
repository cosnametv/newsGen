import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isValidSupabaseKey, isValidSupabaseUrl } from './supabaseUrl';

const TOKEN_KEY = 'genztv_admin_token';

function supabaseConfig(): { url: string; anon: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const anon = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!isValidSupabaseUrl(url) || !isValidSupabaseKey(anon)) return null;
  return { url, anon };
}

/** Public reads (articles, settings). No staff token required. */
export function publicSupabase(): SupabaseClient | null {
  const cfg = supabaseConfig();
  if (!cfg) return null;
  return createClient(cfg.url, cfg.anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Staff writes. Sends the Publishing Studio access token so RLS sees auth.uid(). */
export function studioSupabase(): SupabaseClient | null {
  const cfg = supabaseConfig();
  const token = (() => {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  })();
  if (!cfg || !token) return null;
  return createClient(cfg.url, cfg.anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}
