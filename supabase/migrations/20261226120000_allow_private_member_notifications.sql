-- Allow private member account notifications in the server-only app_records store.
-- Access remains restricted by the existing RLS and table grants.
alter table public.app_records
  drop constraint if exists app_records_collection_check;

alter table public.app_records
  add constraint app_records_collection_check
  check (collection = any (array[
    'members'::text, 'prayers'::text, 'baptisms'::text, 'events'::text,
    'sermons'::text, 'media'::text, 'announcements'::text,
    'contactMessages'::text, 'emailHistory'::text, 'livestream'::text,
    'siteSettings'::text, 'enabledLangs'::text, 'churchRoles'::text,
    'adminNotificationReads'::text, 'memberNotifications'::text
  ]));
