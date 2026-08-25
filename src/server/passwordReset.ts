import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { getSupabaseAdmin } from './supabase';
import { getStaffByEmail, type StaffRecord } from './adminRoster';

const CODE_TTL_MS = 15 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

const GENERIC_SENT =
  'If that email is a staff account, a 6-digit code is on the way.';

export type PasswordResetResult = {
  status: number;
  body: Record<string, unknown>;
};

function hashResetCode(userId: string, code: string): string {
  return createHash('sha256').update(`${userId}:${code}`).digest('hex');
}

function hashesEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function sixDigitCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

function isStaffRole(role: string): boolean {
  return role === 'admin' || role === 'editor';
}

async function sendResetCodeEmail(
  staff: StaffRecord,
  code: string
): Promise<boolean> {
  const key = String(process.env.RESEND_API_KEY || '').trim();
  if (!key) {
    console.error('RESEND_API_KEY is not set; staff reset email not sent.');
    return false;
  }
  const from =
    String(process.env.RESEND_FROM || '').trim() ||
    'GenZ TV News <hello@genztvnews.co.ke>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [staff.email],
      subject: 'Your Publishing Studio reset code',
      text:
        `Hi ${staff.displayName},\n\n` +
        `Your GenZ TV News Publishing Studio password reset code is ${code}.\n\n` +
        `It expires in 15 minutes. If you did not request this, you can ignore this email.\n`,
      html:
        `<p>Hi ${staff.displayName},</p>` +
        `<p>Your <strong>Publishing Studio</strong> password reset code is:</p>` +
        `<p style="font-size:28px;letter-spacing:6px;font-weight:800">${code}</p>` +
        `<p>It expires in 15 minutes. If you did not request this, ignore this email.</p>`,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error('Resend failed:', res.status, detail.slice(0, 300));
  }
  return res.ok;
}

async function clearReset(userId: string) {
  await getSupabaseAdmin()
    .from('admin_auth')
    .update({
      reset_code_hash: null,
      reset_expires_at: null,
      reset_attempts: 0,
    })
    .eq('user_id', userId);
}

export async function handleForgotPassword(
  emailInput: string
): Promise<PasswordResetResult> {
  const email = String(emailInput || '').trim().toLowerCase();
  if (!email || !email.includes('@') || email.length > 120) {
    return {
      status: 400,
      body: { error: 'Enter your staff email address.' },
    };
  }

  const staff = await getStaffByEmail(email);
  if (!staff || !isStaffRole(staff.role)) {
    return { status: 200, body: { ok: true, message: GENERIC_SENT } };
  }

  const code = sixDigitCode();
  const { error } = await getSupabaseAdmin()
    .from('admin_auth')
    .update({
      reset_code_hash: hashResetCode(staff.userId, code),
      reset_expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
      reset_attempts: 0,
    })
    .eq('user_id', staff.userId);
  if (error) {
    console.error('reset code store failed:', error.message);
    return { status: 500, body: { error: 'Could not start password reset.' } };
  }

  const sent = await sendResetCodeEmail(staff, code);
  if (!sent) {
    await clearReset(staff.userId);
    return {
      status: 500,
      body: { error: 'Could not send the reset code. Try again later.' },
    };
  }

  return { status: 200, body: { ok: true, message: GENERIC_SENT } };
}

export async function handleResetPassword(input: {
  email?: unknown;
  code?: unknown;
  password?: unknown;
}): Promise<PasswordResetResult> {
  const email = String(input.email || '').trim().toLowerCase();
  const code = String(input.code || '').replace(/\s+/g, '');
  const password = String(input.password || '');

  if (!email.includes('@')) {
    return { status: 400, body: { error: 'Enter your staff email address.' } };
  }
  if (!/^\d{6}$/.test(code)) {
    return { status: 400, body: { error: 'Enter the 6-digit code from your email.' } };
  }
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return {
      status: 400,
      body: { error: `Password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters.` },
    };
  }

  const staff = await getStaffByEmail(email);
  if (!staff || !isStaffRole(staff.role)) {
    return { status: 401, body: { error: 'Invalid or expired code.' } };
  }

  const { data, error } = await getSupabaseAdmin()
    .from('admin_auth')
    .select('reset_code_hash, reset_expires_at, reset_attempts')
    .eq('user_id', staff.userId)
    .maybeSingle();
  if (error || !data?.reset_code_hash || !data.reset_expires_at) {
    return { status: 401, body: { error: 'Invalid or expired code.' } };
  }

  const attempts = Number(data.reset_attempts) || 0;
  if (attempts >= MAX_VERIFY_ATTEMPTS) {
    await clearReset(staff.userId);
    return { status: 401, body: { error: 'Invalid or expired code.' } };
  }

  const expires = new Date(String(data.reset_expires_at)).getTime();
  if (!Number.isFinite(expires) || expires < Date.now()) {
    await clearReset(staff.userId);
    return { status: 401, body: { error: 'Invalid or expired code.' } };
  }

  const expected = String(data.reset_code_hash);
  const actual = hashResetCode(staff.userId, code);
  if (!hashesEqual(expected, actual)) {
    await getSupabaseAdmin()
      .from('admin_auth')
      .update({ reset_attempts: attempts + 1 })
      .eq('user_id', staff.userId);
    return { status: 401, body: { error: 'Invalid or expired code.' } };
  }

  const db = getSupabaseAdmin();
  const { error: updateError } = await db.auth.admin.updateUserById(staff.userId, {
    password,
  });
  if (updateError) {
    return {
      status: 400,
      body: { error: updateError.message || 'Could not update password.' },
    };
  }

  await db
    .from('admin_auth')
    .update({
      must_change_password: false,
      reset_code_hash: null,
      reset_expires_at: null,
      reset_attempts: 0,
    })
    .eq('user_id', staff.userId);

  return { status: 200, body: { ok: true } };
}
