-- GenZ TV News — Supabase schema
-- Run in Supabase SQL Editor (or via CLI): supabase/migrations/001_init.sql

-- Articles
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

-- Comments
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles (id) on delete cascade,
  author text not null default 'GenZ Reader',
  body text not null,
  likes integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists comments_article_id_idx on public.comments (article_id, created_at desc);

-- Site settings (authors + categories)
create table if not exists public.site_settings (
  id text primary key default 'default',
  authors text[] not null default array['Kevine Omondi', 'GenZ TV Editorial'],
  default_author text not null default 'Kevine Omondi',
  categories text[] not null default array['Politics', 'Tech & AI', 'Business', 'Entertainment', 'Sports'],
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id)
values ('default')
on conflict (id) do nothing;

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists articles_set_updated_at on public.articles;
create trigger articles_set_updated_at
  before update on public.articles
  for each row execute function public.set_updated_at();

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- RLS: public read; writes go through Express with service role
alter table public.articles enable row level security;
alter table public.comments enable row level security;
alter table public.site_settings enable row level security;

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

-- Storage bucket for hero media
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read media" on storage.objects;
create policy "Public read media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'media');

-- Note: uploads are performed by the Express server with the service role key
-- (bypasses RLS). Create an admin user in Authentication → Users (email + password).
