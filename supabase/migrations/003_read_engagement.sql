-- Accumulate reader dwell time for auto-trending
alter table public.articles
  add column if not exists read_seconds integer not null default 0;

create index if not exists articles_engagement_idx
  on public.articles (views desc, read_seconds desc);
