-- Studio writes from the browser (Publishing Studio JWT).
-- admin_auth has no authenticated read policy, so this SECURITY DEFINER
-- function is how RLS checks staff access.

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
