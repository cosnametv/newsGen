const PLACEHOLDER_HOST_RE =
  /(your[_-]?project[_-]?ref|project[_-]?ref|your[_-]?supabase|placeholder|example\.com)/i;

const PLACEHOLDER_KEY_RE =
  /^(your[_-]?|placeholder|changeme|xxx+|replace[_-]?me)/i;

/** Returns true only when a Supabase URL is syntactically valid and not a template placeholder. */
export function isValidSupabaseUrl(raw: string | undefined | null): boolean {
  const value = String(raw || '').trim();
  if (!value) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (!parsed.hostname || PLACEHOLDER_HOST_RE.test(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

/** Returns true only when a Supabase key is non-empty and not a template placeholder. */
export function isValidSupabaseKey(raw: string | undefined | null): boolean {
  const value = String(raw || '').trim();
  if (!value) return false;
  return !PLACEHOLDER_KEY_RE.test(value);
}
