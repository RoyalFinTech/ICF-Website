-- ICF Gambia production schema. Run in the Supabase SQL Editor.
-- The service-role key must remain server-side.
create extension if not exists pgcrypto;

create table if not exists public.app_records (
  collection text not null check (collection in (
    'members','prayers','baptisms','events','sermons','media','announcements',
    'contactMessages','emailHistory','livestream','siteSettings','enabledLangs','churchRoles','adminNotificationReads','memberNotifications'
  )),
  record_id text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (collection, record_id)
);
create index if not exists app_records_collection_created_idx on public.app_records (collection, created_at desc);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'ICF Administrator',
  role text not null default 'admin' check (role in ('admin','super_admin','senior_pastor','junior_pastor','media_admin','worship_admin')),
  created_at timestamptz not null default now()
);

alter table public.app_records enable row level security;
alter table public.admin_users enable row level security;
-- No anon/authenticated policies are intentionally created. The Express backend
-- uses the service-role key and performs all authorization checks server-side.

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('church-public','church-public',true,15728640,
  array['image/jpeg','image/png','image/webp','image/gif','application/pdf','audio/mpeg','audio/mp4','audio/wav','audio/ogg','audio/webm','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('church-private','church-private',false,15728640,
  array['image/jpeg','image/png','image/webp','application/pdf','audio/mpeg','audio/mp4','audio/wav','audio/ogg','video/mp4','video/webm'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- After creating an administrator in Supabase Authentication, grant its UUID:
-- insert into public.admin_users (user_id,display_name,role)
-- values ('REPLACE-WITH-AUTH-USER-UUID','ICF Administrator','super_admin');

-- Keep direct browser/API roles away from private application records.
-- The Express server uses the service_role key, kept only in Render environment variables.
revoke all privileges on table public.app_records, public.admin_users from public, anon, authenticated;
grant select, insert, update, delete on table public.app_records, public.admin_users to service_role;


-- Worship & Broadcast Studio presentation settings.
alter table public.broadcast_sessions add column if not exists presentation_config jsonb not null default '{}'::jsonb;


-- ICF-managed hymn library. Only the protected Express service_role backend can access it.
create table if not exists public.worship_hymns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 180),
  hymn_number text not null default '',
  lyrics text not null check (char_length(lyrics) between 1 and 12000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.worship_hymns enable row level security;
revoke all privileges on table public.worship_hymns from public, anon, authenticated;
grant select, insert, update, delete on table public.worship_hymns to service_role;
create index if not exists worship_hymns_created_idx on public.worship_hymns (created_at desc);


-- Private metadata for LiveKit cloud recordings; media objects remain in private Backblaze B2 storage.
create table if not exists public.broadcast_recordings (
  id uuid primary key default gen_random_uuid(),
  broadcast_session_id uuid not null references public.broadcast_sessions(id) on delete cascade,
  egress_id text unique,
  status text not null default 'starting' check (status in ('starting','active','stopping','completed','failed','aborted')),
  storage_bucket text not null default '',
  storage_path text not null default '',
  mime_type text not null default 'video/mp4',
  file_size_bytes bigint,
  duration_seconds integer,
  error_message text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists broadcast_recordings_session_started_idx on public.broadcast_recordings (broadcast_session_id, started_at desc);
alter table public.broadcast_recordings enable row level security;
revoke all privileges on table public.broadcast_recordings from public, anon, authenticated;
grant select, insert, update, delete on table public.broadcast_recordings to service_role;

create index if not exists broadcast_recordings_created_by_idx on public.broadcast_recordings (created_by);

-- Extend the legacy recording status constraint for LiveKit cloud recordings.
alter table public.broadcast_sessions drop constraint if exists broadcast_sessions_recording_status_check;
alter table public.broadcast_sessions add constraint broadcast_sessions_recording_status_check check (recording_status = any (array['not_requested','local_recording','downloaded','archived','delete_pending','deleted','failed','cloud_recording','cloud_saved']::text[]));


-- Append-only audit history for administrator actions. Direct browser/API roles have no access.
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
returns trigger language plpgsql set search_path = pg_catalog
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
