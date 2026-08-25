-- Staff forgot-password codes (6-digit, hashed). Service role only.
alter table public.admin_auth
  add column if not exists reset_code_hash text,
  add column if not exists reset_expires_at timestamptz,
  add column if not exists reset_attempts integer not null default 0;
