-- „Șterge toate datele mele” șterge și contul anonim. Se rulează după schema.sql.
create index if not exists reports_reporter_idx on public.reports (reporter);

create or replace function public.delete_my_data() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  delete from public.ads where owner = me;
  delete from public.chats where starter = me;
  delete from public.reports where reporter = me;
  -- Doar conturile anonime, create automat de aplicație.
  delete from auth.users where id = me and is_anonymous;
end $$;
