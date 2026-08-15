-- Hero media uploads: bucket types + storage write policies.
-- Browser inserts into storage.objects fail without these policies.
-- Publishing Studio also uploads via admin-auth (service role, bypasses RLS).

update storage.buckets
set
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = null
where id = 'media';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'media', 'media', true, 8388608, null
where not exists (select 1 from storage.buckets where id = 'media');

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
