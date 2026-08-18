-- Staff can read daily view buckets (the performance modal).
-- Creates is_studio_admin() first — production may never have run 006.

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

create table if not exists public.article_view_days (
  article_id uuid not null references public.articles (id) on delete cascade,
  day date not null,
  views integer not null default 0,
  primary key (article_id, day)
);

alter table public.article_view_days enable row level security;

drop policy if exists "Studio admins read view days" on public.article_view_days;
create policy "Studio admins read view days"
  on public.article_view_days for select
  to authenticated
  using (public.is_studio_admin());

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
