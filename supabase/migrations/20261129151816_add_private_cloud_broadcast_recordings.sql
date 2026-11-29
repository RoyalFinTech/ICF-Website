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
create index if not exists broadcast_recordings_session_started_idx
  on public.broadcast_recordings (broadcast_session_id, started_at desc);
alter table public.broadcast_recordings enable row level security;
revoke all privileges on table public.broadcast_recordings from public, anon, authenticated;
grant select, insert, update, delete on table public.broadcast_recordings to service_role;
