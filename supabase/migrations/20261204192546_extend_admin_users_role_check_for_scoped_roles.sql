alter table public.admin_users drop constraint if exists admin_users_role_check;
alter table public.admin_users add constraint admin_users_role_check
check (role = any (array['admin','super_admin','senior_pastor','junior_pastor','media_admin','worship_admin']::text[]));
