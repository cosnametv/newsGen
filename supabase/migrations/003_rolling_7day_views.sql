-- Switch get_article_performance weekly window from Monday–Sunday to rolling last 7 days
-- (today in Africa/Nairobi plus the previous 6 calendar days = 7 days inclusive).

create or replace function public.get_article_performance(p_article_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_published_at timestamptz;
  v_views integer;
  v_today date;
  v_yesterday date;
  v_week_start date;
  v_today_views integer := 0;
  v_yesterday_views integer := 0;
  v_week_views integer := 0;
begin
  if not public.is_staff() then
    raise exception 'Not authorized';
  end if;

  select title, published_at, views
    into v_title, v_published_at, v_views
  from public.articles
  where id = p_article_id;

  if not found then
    return null;
  end if;

  v_today := (now() at time zone 'Africa/Nairobi')::date;
  v_yesterday := v_today - 1;
  v_week_start := v_today - 6;

  select coalesce(views, 0) into v_today_views
  from public.article_view_days
  where article_id = p_article_id and day = v_today;

  select coalesce(views, 0) into v_yesterday_views
  from public.article_view_days
  where article_id = p_article_id and day = v_yesterday;

  v_week_views := coalesce((
    select sum(views)
    from public.article_view_days
    where article_id = p_article_id
      and day >= v_week_start
      and day <= v_today
  ), 0);

  return jsonb_build_object(
    'title', v_title,
    'publishedAt', v_published_at,
    'today', coalesce(v_today_views, 0),
    'yesterday', coalesce(v_yesterday_views, 0),
    'thisWeek', coalesce(v_week_views, 0),
    'sincePublished', coalesce(v_views, 0)
  );
end;
$$;

revoke all on function public.get_article_performance(uuid) from public;
grant execute on function public.get_article_performance(uuid) to authenticated, service_role;
