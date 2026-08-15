import { getSupabaseAdmin } from './supabase.js';

export async function isRegisteredAdmin(userId?: string | null): Promise<boolean> {
  if (!userId) return false;
  const { data, error } = await getSupabaseAdmin()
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
