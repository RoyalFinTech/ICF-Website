-- Append-only administrator audit history. Browser/API roles receive no privileges.
create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_email text not null default '',
  actor_name text not null default '',
  actor_role text not null default '',
  action text not null check (char_length(action) between 1 and 120),
  resource_type text not null default '',
  resource_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);
create index if not exists admin_audit_logs_actor_idx on public.admin_audit_logs (actor_user_id, created_at desc);
alter table public.admin_audit_logs enable row level security;
revoke all privileges on table public.admin_audit_logs from public, anon, authenticated;
revoke all privileges on table public.admin_audit_logs from service_role;
grant select, insert on table public.admin_audit_logs to service_role;
revoke all privileges on function public.prevent_admin_audit_log_mutation() from public, anon, authenticated, service_role;
create or replace function public.prevent_admin_audit_log_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Administrator audit records are append-only';
end;
$$;
revoke all on function public.prevent_admin_audit_log_mutation() from public, anon, authenticated;
drop trigger if exists admin_audit_logs_append_only on public.admin_audit_logs;
create trigger admin_audit_logs_append_only
before update or delete on public.admin_audit_logs
for each row execute function public.prevent_admin_audit_log_mutation();
