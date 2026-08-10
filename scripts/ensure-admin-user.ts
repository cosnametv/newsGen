/**
 * Create or update the Publishing Studio admin in Supabase Auth.
 * Usage: npx tsx scripts/ensure-admin-user.ts
 *
 * Reads ADMIN_EMAIL + ADMIN_PASSWORD from .env
 */
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const url = process.env.SUPABASE_URL?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';

if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

if (!email || !password) {
  console.error('Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env');
  process.exit(1);
}

if (password.length < 12) {
  console.error('ADMIN_PASSWORD must be at least 12 characters.');
  process.exit(1);
}

if (/genzadmin123|password|123456/i.test(password)) {
  console.error('ADMIN_PASSWORD looks like a default/weak password. Choose a stronger one.');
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

async function main() {
  console.log(`Ensuring admin user: ${email}`);

  const existing = await findUserByEmail(email!);
  const meta = {
    app_metadata: { role: 'admin' },
    user_metadata: { role: 'admin', name: 'Publishing Studio' },
    email_confirm: true,
    password,
  };

  if (existing) {
    const { data, error } = await admin.auth.admin.updateUserById(existing.id, meta);
    if (error) throw error;
    console.log(`Updated existing admin (${data.user.id}) with app_metadata.role=admin.`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      ...meta,
    });
    if (error) throw error;
    console.log(`Created admin (${data.user.id}) with app_metadata.role=admin.`);
  }

  // Smoke-test sign-in with anon key
  const anon = createClient(url!, process.env.SUPABASE_ANON_KEY!.trim(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: signedIn, error: signInError } = await anon.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError || !signedIn.session) {
    throw new Error(signInError?.message || 'Sign-in smoke test failed.');
  }

  console.log('Login smoke test OK.');
  console.log(`Use email "${email}" on /admin/write`);
  console.log('In Supabase Auth: disable public sign-ups.');
}

main().catch((err) => {
  console.error('Failed:', err.message || err);
  process.exit(1);
});
