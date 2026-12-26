-- Serialize member status transitions and notification delivery in PostgreSQL.
-- Row locks ensure simultaneous administrator updates cannot create competing intents.
create or replace function public.admin_update_member_with_notification(
  p_member_id text,
  p_member_data jsonb,
  p_actor_name text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_previous jsonb;
  v_next jsonb;
  v_pending jsonb;
  v_notice jsonb;
  v_created boolean := false;
  v_approved boolean;
begin
  if p_member_id is null or length(p_member_id) = 0 or length(p_member_id) > 150
     or jsonb_typeof(p_member_data) <> 'object'
     or p_member_data->>'id' is distinct from p_member_id then
    raise exception 'Invalid member update';
  end if;

  select data into v_previous
  from public.app_records
  where collection = 'members' and record_id = p_member_id
  for update;

  -- Never accept notification state supplied by the browser.
  v_next := p_member_data - 'memberNotificationPending';

  -- Recover a previously persisted intent (from the pre-atomic implementation)
  -- within the same transaction before clearing it from the member row.
  v_pending := v_previous->'memberNotificationPending';
  if jsonb_typeof(v_pending) = 'object'
     and v_pending->>'id' is not null
     and v_pending->>'memberId' = p_member_id then
    insert into public.app_records(collection,record_id,data)
    values ('memberNotifications',v_pending->>'id',v_pending)
    on conflict (collection,record_id) do nothing;
    v_created := true;
  end if;

  if v_previous is not null
     and coalesce(v_previous->>'authUserId','') <> ''
     and v_previous->>'status' is distinct from v_next->>'status'
     and v_next->>'status' in ('approved','suspended') then
    v_approved := v_next->>'status' = 'approved';
    v_notice := jsonb_build_object(
      'id',gen_random_uuid()::text,
      'memberId',p_member_id,
      'type',case when v_approved then 'membership_approved' else 'membership_suspended' end,
      'title',case when v_approved then 'Your ICF membership has been approved' else 'Your ICF membership status has changed' end,
      'message',case when v_approved then 'Your membership application has been approved. You can now sign in to your ICF member account.' else 'Your membership is currently suspended. Please contact the ICF church office for assistance.' end,
      'createdAt',to_jsonb(now())#>>'{}',
      'read',false,
      'actorName',left(coalesce(nullif(p_actor_name,''),'ICF Administrator'),120)
    );
    insert into public.app_records(collection,record_id,data)
    values ('memberNotifications',v_notice->>'id',v_notice);
    v_created := true;
  end if;

  insert into public.app_records(collection,record_id,data,updated_at)
  values ('members',p_member_id,v_next,now())
  on conflict (collection,record_id)
  do update set data=excluded.data, updated_at=excluded.updated_at;

  return jsonb_build_object('record',v_next,'memberNotificationCreated',v_created);
end;
$$;

create or replace function public.admin_deliver_pending_member_notification(p_member_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_member jsonb;
  v_pending jsonb;
  v_completed jsonb;
begin
  select data into v_member
  from public.app_records
  where collection='members' and record_id=p_member_id
  for update;
  if v_member is null then
    return jsonb_build_object('found',false,'delivered',false,'pending',false);
  end if;
  v_pending := v_member->'memberNotificationPending';
  if jsonb_typeof(v_pending) <> 'object'
     or v_pending->>'id' is null
     or v_pending->>'memberId' is distinct from p_member_id then
    return jsonb_build_object('found',true,'delivered',false,'pending',false,'member',v_member);
  end if;
  insert into public.app_records(collection,record_id,data)
  values ('memberNotifications',v_pending->>'id',v_pending)
  on conflict (collection,record_id) do nothing;
  v_completed := v_member - 'memberNotificationPending';
  update public.app_records set data=v_completed, updated_at=now()
  where collection='members' and record_id=p_member_id;
  return jsonb_build_object('found',true,'delivered',true,'pending',false,'member',v_completed);
end;
$$;

revoke all on function public.admin_update_member_with_notification(text,jsonb,text) from public, anon, authenticated;
revoke all on function public.admin_deliver_pending_member_notification(text) from public, anon, authenticated;
grant execute on function public.admin_update_member_with_notification(text,jsonb,text) to service_role;
grant execute on function public.admin_deliver_pending_member_notification(text) to service_role;
