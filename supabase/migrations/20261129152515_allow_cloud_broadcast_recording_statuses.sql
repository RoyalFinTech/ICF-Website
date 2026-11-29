alter table public.broadcast_sessions drop constraint if exists broadcast_sessions_recording_status_check;
alter table public.broadcast_sessions add constraint broadcast_sessions_recording_status_check check (recording_status = any (array['not_requested','pending','local_recording','downloaded','archived','delete_pending','deleted','failed','cloud_recording','cloud_saved']::text[]));
