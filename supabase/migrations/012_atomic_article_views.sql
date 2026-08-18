-- Atomic view counter. Concurrent readers all increment; no read-then-overwrite.
-- Browser (anon) calls this on each article page load, including refresh.

create table if not exists public.article_view_days (
  article_id uuid not null references public.articles (id) on delete cascade,
  day date not null,
  views integer not null default 0,
  primary key (article_id, day)
);

create index if not exists article_view_days_day_idx
  on public.article_view_days (day desc);

alter table public.article_view_days enable row level security;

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
