-- Editors can sign in to Publishing Studio (not admins).
-- display_name is the byline used on articles; must_change_password is set
-- when an admin creates the account with a default password.

alter table public.admin_auth
  add column if not exists display_name text not null default '',
  add column if not exists must_change_password boolean not null default false;

update public.admin_auth
set display_name = initcap(replace(split_part(email, '@', 1), '.', ' '))
where trim(display_name) = '';
