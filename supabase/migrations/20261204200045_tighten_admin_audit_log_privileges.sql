-- Remove inherited/default write privileges from the server role; audit rows are append-only.
revoke all privileges on table public.admin_audit_logs from service_role;
grant select, insert on table public.admin_audit_logs to service_role;
revoke all privileges on function public.prevent_admin_audit_log_mutation() from public, anon, authenticated, service_role;
