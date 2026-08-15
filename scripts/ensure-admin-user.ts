/**
 * Grant Publishing Studio access to an existing Supabase Auth user.
 * Does not set or store passwords — create the user in Authentication first.
 *
 * Usage:
 *   npx tsx scripts/ensure-admin-user.ts staff@example.com
 *   npx tsx scripts/ensure-admin-user.ts editor@example.com another@example.com
 */
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const url = process.env.SUPABASE_URL?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const emails = process.argv
  .slice(2)
  .map((e) => e.trim().toLowerCase())
  .filter((e) => e.includes('@'));

if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

if (emails.length === 0) {
  console.error('Usage: npx tsx scripts/ensure-admin-user.ts staff@example.com');
  console.error('Create the Auth user in Supabase Authentication first (email + password).');
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function findUserByEmail(target: string) {
  let page = 1;
  const perPage = 200;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const found = data.users.find(
      (u: { id: string; email?: string | null }) =>
        (u.email || '').toLowerCase() === target
    );
    if (found) return found;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

async function grant(email: string) {
  const user = await findUserByEmail(email);
  if (!user) {
    throw new Error(
      `No Auth user for ${email}. Add them in Supabase → Authentication → Users, then re-run.`
    );
  }

  const { data, error } = await admin.rpc('grant_studio_admin', {
    p_email: email,
  });

  if (error) {
    const { error: upsertError } = await admin.from('admin_auth').upsert(
      {
        user_id: user.id,
        email,
        role: 'admin',
        is_active: true,
      },
      { onConflict: 'user_id' }
    );
    if (upsertError) {
      throw new Error(
        `${upsertError.message}. Run supabase/migrations/005_admin_auth.sql in the SQL editor first.`
      );
    }
    console.log(`Granted studio admin: ${email} (${user.id})`);
    return;
  }

  console.log(`Granted studio admin: ${email} (${data || user.id})`);
}

async function main() {
  for (const email of emails) {
    await grant(email);
  }
  console.log('Passwords stay in Supabase Auth only. Sign in at /admin/write.');
}

main().catch((err) => {
  console.error('Failed:', err.message || err);
  process.exit(1);
});
