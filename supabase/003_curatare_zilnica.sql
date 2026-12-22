-- Curățare zilnică. Se rulează după 002.
create or replace function private.cleanup() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.ads where created_at < now() - interval '1 year';
  -- Conturi anonime vechi, fără anunțuri, conversații, mesaje sau raportări.
  delete from auth.users u
  where u.is_anonymous
    and u.created_at < now() - interval '30 days'
    and not exists (select from public.ads where owner = u.id)
    and not exists (select from public.chats where starter = u.id)
    and not exists (select from public.messages where sender = u.id)
    and not exists (select from public.reports where reporter = u.id);
end $$;
revoke execute on function private.cleanup() from public, anon, authenticated;

-- pg_cron există în Supabase, dar nu și în baza locală de test.
do $$
begin
  if exists (select from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('regasit-curatare', '17 3 * * *', 'select private.cleanup()');
  end if;
end $$;
