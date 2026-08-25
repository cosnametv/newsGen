import { getSupabaseAdmin } from './supabase';

export type StaffRole = 'admin' | 'editor';

export type StaffRecord = {
  userId: string;
  email: string;
  displayName: string;
  role: StaffRole;
  isActive: boolean;
  mustChangePassword: boolean;
};

function displayNameFromEmail(email: string): string {
  const local = String(email || '').split('@')[0] || 'Editor';
  return local
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function mapStaffRow(row: Record<string, unknown> | null): StaffRecord | null {
  if (!row) return null;
  const userId = String(row.user_id || '');
  const email = String(row.email || '').toLowerCase();
  if (!userId) return null;
  const role: StaffRole = row.role === 'editor' ? 'editor' : 'admin';
  const name = String(row.display_name || '').trim();
  return {
    userId,
    email,
    displayName: name || displayNameFromEmail(email),
    role,
    isActive: row.is_active !== false,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

export async function getStaffRecord(
  userId?: string | null
): Promise<StaffRecord | null> {
  if (!userId) return null;
  const { data, error } = await getSupabaseAdmin()
    .from('admin_auth')
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) {
    console.error('admin_auth lookup failed:', error.message);
    return null;
  }
  return mapStaffRow(data as Record<string, unknown> | null);
}

export async function getStaffByEmail(
  email?: string | null
): Promise<StaffRecord | null> {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) return null;
  const { data, error } = await getSupabaseAdmin()
    .from('admin_auth')
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .eq('is_active', true)
    .ilike('email', normalized)
    .maybeSingle();
  if (error) {
    console.error('admin_auth email lookup failed:', error.message);
    return null;
  }
  return mapStaffRow(data as Record<string, unknown> | null);
}

export async function isRegisteredAdmin(userId?: string | null): Promise<boolean> {
  const staff = await getStaffRecord(userId);
  return Boolean(staff);
}
