import { getSupabaseAdmin } from './supabase';
import { clampText } from './security';
import {
  getStaffRecord,
  mapStaffRow,
  type StaffRecord,
  type StaffRole,
} from './adminRoster';

export type StudioActionResult = {
  status: number;
  body: Record<string, unknown>;
};

const NAME_MAX = 80;
const EMAIL_MAX = 120;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

function normalizeEmail(value: unknown): string {
  return clampText(String(value || '').toLowerCase(), EMAIL_MAX, '');
}

function normalizeName(value: unknown): string {
  return clampText(String(value || ''), NAME_MAX, '');
}

async function findAuthUserIdByEmail(email: string): Promise<string | null> {
  const admin = getSupabaseAdmin();
  let page = 1;
  const perPage = 200;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = (data.users || []) as Array<{ id: string; email?: string | null }>;
    const found = users.find((u) => (u.email || '').toLowerCase() === email);
    if (found) return found.id;
    if (users.length < perPage) return null;
    page += 1;
  }
}

async function syncAuthorNames(authors: string[], defaultAuthor?: string) {
  const names = [...new Set(authors.map((n) => n.trim()).filter(Boolean))];
  if (names.length === 0) return;
  const db = getSupabaseAdmin();
  const { data: current } = await db
    .from('site_settings')
    .select('categories, default_author')
    .eq('id', 'default')
    .maybeSingle();
  const categories = Array.isArray(current?.categories)
    ? current.categories
    : ['Politics', 'Business', 'Tech & AI', 'Sports', 'Global'];
  const nextDefault =
    defaultAuthor && names.includes(defaultAuthor)
      ? defaultAuthor
      : names.includes(String(current?.default_author || ''))
        ? String(current?.default_author)
        : names[0];
  await db.from('site_settings').upsert({
    id: 'default',
    authors: names,
    default_author: nextDefault,
    categories,
  });
}

export async function listStaffRecords(): Promise<StaffRecord[]> {
  const { data, error } = await getSupabaseAdmin()
    .from('admin_auth')
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .eq('is_active', true)
    .order('display_name', { ascending: true });
  if (error) throw error;
  return (data || []).map((row) => mapStaffRow(row)).filter(Boolean) as StaffRecord[];
}

export async function handleListStaff(
  actor: StaffRecord
): Promise<StudioActionResult> {
  if (actor.role !== 'admin') {
    return { status: 403, body: { error: 'Only admins can manage editors.' } };
  }
  const staff = await listStaffRecords();
  return { status: 200, body: { ok: true, staff } };
}

export async function handleCreateEditor(
  actor: StaffRecord,
  payload: Record<string, unknown>
): Promise<StudioActionResult> {
  if (actor.role !== 'admin') {
    return { status: 403, body: { error: 'Only admins can add editors.' } };
  }

  const displayName = normalizeName(payload.displayName || payload.name);
  const email = normalizeEmail(payload.email);
  const password = String(payload.password || '');

  if (!displayName) {
    return { status: 400, body: { error: 'Author name is required.' } };
  }
  if (!email.includes('@')) {
    return { status: 400, body: { error: 'A valid email is required.' } };
  }
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return {
      status: 400,
      body: { error: `Password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters.` },
    };
  }

  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from('admin_auth')
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .eq('email', email)
    .maybeSingle();

  if (existing?.is_active) {
    return { status: 409, body: { error: 'That email already has a studio login.' } };
  }

  let userId = existing?.user_id || (await findAuthUserIdByEmail(email));
  if (!userId) {
    const created = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName, role: 'editor' },
    });
    if (created.error || !created.data.user) {
      return {
        status: 400,
        body: { error: created.error?.message || 'Could not create the editor login.' },
      };
    }
    userId = created.data.user.id;
  } else {
    const updated = await db.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName, role: 'editor' },
    });
    if (updated.error) {
      return {
        status: 400,
        body: { error: updated.error.message || 'Could not update the editor login.' },
      };
    }
  }

  const row = {
    user_id: userId,
    email,
    role: 'editor' as StaffRole,
    is_active: true,
    display_name: displayName,
    must_change_password: true,
  };
  const { data: saved, error } = await db
    .from('admin_auth')
    .upsert(row, { onConflict: 'user_id' })
    .select('user_id, email, role, is_active, display_name, must_change_password')
    .single();
  if (error || !saved) {
    return { status: 500, body: { error: error?.message || 'Could not save editor.' } };
  }

  const staff = await listStaffRecords();
  await syncAuthorNames(
    staff.map((s) => s.displayName),
    displayName
  );

  return {
    status: 200,
    body: {
      ok: true,
      editor: mapStaffRow(saved),
      staff,
      authors: staff.map((s) => s.displayName),
    },
  };
}

export async function handleDeleteEditor(
  actor: StaffRecord,
  payload: Record<string, unknown>
): Promise<StudioActionResult> {
  if (actor.role !== 'admin') {
    return { status: 403, body: { error: 'Only admins can remove editors.' } };
  }

  const userId = String(payload.userId || payload.id || '').trim();
  if (!userId) {
    return { status: 400, body: { error: 'Editor id is required.' } };
  }
  if (userId === actor.userId) {
    return { status: 400, body: { error: 'You cannot remove your own login.' } };
  }

  const target = await getStaffRecord(userId);
  if (!target) {
    return { status: 404, body: { error: 'Editor not found.' } };
  }
  if (target.role === 'admin') {
    return { status: 403, body: { error: 'Admin accounts cannot be removed here.' } };
  }

  const db = getSupabaseAdmin();
  const { error } = await db
    .from('admin_auth')
    .update({ is_active: false, must_change_password: false })
    .eq('user_id', userId);
  if (error) {
    return { status: 500, body: { error: error.message } };
  }

  const staff = await listStaffRecords();
  if (staff.length > 0) {
    await syncAuthorNames(staff.map((s) => s.displayName));
  }

  return { status: 200, body: { ok: true, staff, authors: staff.map((s) => s.displayName) } };
}

export async function handleChangePassword(
  actor: StaffRecord,
  payload: Record<string, unknown>
): Promise<StudioActionResult> {
  const password = String(payload.password || payload.newPassword || '');
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return {
      status: 400,
      body: { error: `Password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters.` },
    };
  }

  const db = getSupabaseAdmin();
  const { error } = await db.auth.admin.updateUserById(actor.userId, { password });
  if (error) {
    return { status: 400, body: { error: error.message || 'Could not change password.' } };
  }

  const { error: flagError } = await db
    .from('admin_auth')
    .update({ must_change_password: false })
    .eq('user_id', actor.userId);
  if (flagError) {
    console.error('must_change_password update failed:', flagError.message);
  }

  const profile = await getStaffRecord(actor.userId);
  return {
    status: 200,
    body: { ok: true, profile: profile || { ...actor, mustChangePassword: false } },
  };
}

export async function handleStudioStaffAction(
  actor: StaffRecord,
  payload: Record<string, unknown>
): Promise<StudioActionResult> {
  const action = String(payload.action || '').toLowerCase();
  if (action === 'list-staff') return handleListStaff(actor);
  if (action === 'create-editor') return handleCreateEditor(actor, payload);
  if (action === 'delete-editor') return handleDeleteEditor(actor, payload);
  if (action === 'change-password') return handleChangePassword(actor, payload);
  return { status: 400, body: { error: 'Unknown action' } };
}
