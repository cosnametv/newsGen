-- Publishing Studio staff roster.
-- Passwords live only in Supabase Auth. This table says who may use /admin.

create table if not exists public.admin_auth (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text not null,
  role text not null default 'admin' check (role in ('admin', 'editor')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists admin_auth_email_unique
  on public.admin_auth (lower(email));
create index if not exists admin_auth_active_idx
  on public.admin_auth (user_id)
  where is_active = true;

drop trigger if exists admin_auth_set_updated_at on public.admin_auth;
create trigger admin_auth_set_updated_at
  before update on public.admin_auth
  for each row execute function public.set_updated_at();

alter table public.admin_auth enable row level security;

-- No anon/authenticated policies: only the service role (Edge Function / server) can read or write.

create or replace function public.grant_studio_admin(p_email text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  em text;
begin
  em := lower(trim(p_email));
  if em is null or em = '' or position('@' in em) = 0 then
    raise exception 'A valid email is required';
  end if;

  select id into uid
  from auth.users
  where lower(email) = em
  limit 1;

  if uid is null then
    raise exception 'No Auth user with email %. Create the user in Authentication first.', em;
  end if;

  insert into public.admin_auth (user_id, email, role, is_active)
  values (uid, em, 'admin', true)
  on conflict (user_id) do update
    set email = excluded.email,
        role = 'admin',
        is_active = true,
        updated_at = now();

  return uid;
end;
$$;

revoke all on function public.grant_studio_admin(text) from public, anon, authenticated;
grant execute on function public.grant_studio_admin(text) to service_role;
