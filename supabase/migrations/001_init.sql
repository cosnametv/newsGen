-- GenZ TV News — database schema
-- Run in the Supabase SQL editor (or: supabase db push).

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  slug text not null,
  category text not null,
  author jsonb not null default '{"name":"GenZ TV Editorial","avatar":"","role":"Staff Writer"}'::jsonb,
  published_at timestamptz not null default now(),
  read_time text not null default '3 min read',
  image_url text not null default '',
  image_caption text not null default '',
  content text not null default '',
  summary_bullets text[] not null default '{}',
  views integer not null default 0,
  likes integer not null default 0,
  read_seconds integer not null default 0,
  is_trending boolean not null default false,
  is_breaking boolean not null default false,
  is_featured boolean not null default false,
  tags text[] not null default '{}',
  video_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists articles_slug_unique on public.articles (lower(slug));
create index if not exists articles_category_idx on public.articles (lower(category));
create index if not exists articles_published_at_idx on public.articles (published_at desc);
create index if not exists articles_is_breaking_idx on public.articles (is_breaking) where is_breaking = true;
create index if not exists articles_is_featured_idx on public.articles (is_featured) where is_featured = true;

alter table public.articles
  add column if not exists read_seconds integer not null default 0;

create index if not exists articles_engagement_idx on public.articles (views desc, read_seconds desc);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles (id) on delete cascade,
  author text not null default 'GenZ Reader',
  body text not null,
  likes integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists comments_article_id_idx on public.comments (article_id, created_at desc);

create table if not exists public.site_settings (
  id text primary key default 'default',
  authors text[] not null default array['Kevine Omondi', 'GenZ TV Editorial'],
  default_author text not null default 'Kevine Omondi',
  categories text[] not null default array['Politics', 'Business', 'Tech & AI', 'Sports', 'Global'],
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id)
values ('default')
on conflict (id) do nothing;

drop trigger if exists articles_set_updated_at on public.articles;
create trigger articles_set_updated_at
  before update on public.articles
  for each row execute function public.set_updated_at();

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

create table if not exists public.admin_auth (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '',
  role text not null default 'admin' check (role in ('admin', 'editor')),
  is_active boolean not null default true,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists admin_auth_email_unique
  on public.admin_auth (lower(email));
create index if not exists admin_auth_active_idx
  on public.admin_auth (user_id)
  where is_active = true;

alter table public.admin_auth
  add column if not exists display_name text not null default '',
  add column if not exists must_change_password boolean not null default false,
  add column if not exists reset_code_hash text,
  add column if not exists reset_expires_at timestamptz,
  add column if not exists reset_attempts integer not null default 0;

drop trigger if exists admin_auth_set_updated_at on public.admin_auth;
create trigger admin_auth_set_updated_at
  before update on public.admin_auth
  for each row execute function public.set_updated_at();

create table if not exists public.article_view_days (
  article_id uuid not null references public.articles (id) on delete cascade,
  day date not null,
  views integer not null default 0,
  primary key (article_id, day)
);

create index if not exists article_view_days_day_idx
  on public.article_view_days (day desc);

alter table public.articles enable row level security;
alter table public.comments enable row level security;
alter table public.site_settings enable row level security;
alter table public.admin_auth enable row level security;
alter table public.article_view_days enable row level security;

drop policy if exists "Public read articles" on public.articles;
create policy "Public read articles"
  on public.articles for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read comments" on public.comments;
create policy "Public read comments"
  on public.comments for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read site_settings" on public.site_settings;
create policy "Public read site_settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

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

create or replace function public.is_studio_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_auth
    where user_id = auth.uid()
      and is_active = true
  );
$$;

revoke all on function public.is_studio_admin() from public, anon;
grant execute on function public.is_studio_admin() to authenticated;

drop policy if exists "Studio admins insert articles" on public.articles;
create policy "Studio admins insert articles"
  on public.articles for insert
  to authenticated
  with check (public.is_studio_admin());

drop policy if exists "Studio admins update articles" on public.articles;
create policy "Studio admins update articles"
  on public.articles for update
  to authenticated
  using (public.is_studio_admin())
  with check (public.is_studio_admin());

drop policy if exists "Studio admins delete articles" on public.articles;
create policy "Studio admins delete articles"
  on public.articles for delete
  to authenticated
  using (public.is_studio_admin());

drop policy if exists "Studio admins delete comments" on public.comments;
create policy "Studio admins delete comments"
  on public.comments for delete
  to authenticated
  using (public.is_studio_admin());

drop policy if exists "Studio admins write settings" on public.site_settings;
create policy "Studio admins write settings"
  on public.site_settings for all
  to authenticated
  using (public.is_studio_admin())
  with check (public.is_studio_admin());

drop policy if exists "Studio admins read view days" on public.article_view_days;
create policy "Studio admins read view days"
  on public.article_view_days for select
  to authenticated
  using (public.is_studio_admin());

create or replace function public.record_article_view(p_article_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date;
  v_total integer;
begin
  v_day := (timezone('Africa/Nairobi', now()))::date;

  update public.articles
  set views = coalesce(views, 0) + 1
  where id = p_article_id
  returning views into v_total;

  if not found then
    return null;
  end if;

  insert into public.article_view_days (article_id, day, views)
  values (p_article_id, v_day, 1)
  on conflict (article_id, day)
  do update set views = public.article_view_days.views + 1;

  return v_total;
end;
$$;

revoke all on function public.record_article_view(uuid) from public;
grant execute on function public.record_article_view(uuid) to anon, authenticated, service_role;

create or replace function public.get_article_performance(p_article_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date;
  v_yesterday date;
  v_week_start date;
  v_title text;
  v_published timestamptz;
  v_lifetime integer;
  v_today_views integer := 0;
  v_yesterday_views integer := 0;
  v_week_views integer := 0;
begin
  if auth.role() is distinct from 'service_role' and not public.is_studio_admin() then
    raise exception 'not authorized';
  end if;

  select title, published_at, coalesce(views, 0)
    into v_title, v_published, v_lifetime
  from public.articles
  where id = p_article_id;

  if not found then
    return null;
  end if;

  v_today := (timezone('Africa/Nairobi', now()))::date;
  v_yesterday := v_today - 1;
  v_week_start := v_today - ((extract(isodow from v_today)::int) - 1);

  v_today_views := coalesce((
    select views from public.article_view_days
    where article_id = p_article_id and day = v_today
  ), 0);

  v_yesterday_views := coalesce((
    select views from public.article_view_days
    where article_id = p_article_id and day = v_yesterday
  ), 0);

  v_week_views := coalesce((
    select sum(views) from public.article_view_days
    where article_id = p_article_id
      and day >= v_week_start
      and day <= v_today
  ), 0);

  return jsonb_build_object(
    'title', v_title,
    'publishedAt', v_published,
    'today', coalesce(v_today_views, 0),
    'yesterday', coalesce(v_yesterday_views, 0),
    'thisWeek', coalesce(v_week_views, 0),
    'sincePublished', coalesce(v_lifetime, 0)
  );
end;
$$;

revoke all on function public.get_article_performance(uuid) from public;
grant execute on function public.get_article_performance(uuid) to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 104857600, null)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read media" on storage.objects;
create policy "Public read media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "Studio admins upload media" on storage.objects;
create policy "Studio admins upload media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'media' and public.is_studio_admin());

drop policy if exists "Studio admins update media" on storage.objects;
create policy "Studio admins update media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'media' and public.is_studio_admin())
  with check (bucket_id = 'media' and public.is_studio_admin());

drop policy if exists "Studio admins delete media" on storage.objects;
create policy "Studio admins delete media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'media' and public.is_studio_admin());
