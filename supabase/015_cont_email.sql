-- Cont opțional cu e-mail, ca anunțurile să poată fi recuperate pe alt dispozitiv. Se rulează după 014.
-- Butonul apare pe site doar după ce trimiterea e-mailurilor e configurată în Supabase Auth:
--   update public.push_config set email_login = true;
alter table public.push_config add column email_login boolean not null default false;
create or replace function public.email_login() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select email_login from public.push_config), false)
$$;

-- „Șterge toate datele mele” șterge și contul cu e-mail, nu doar pe cel anonim.
create or replace function public.delete_my_data() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  delete from public.ads where owner = me;
  delete from public.chats where starter = me;
  delete from public.reports where reporter = me;
  delete from auth.users where id = me;
end $$;

revoke execute on function public.email_login() from public;
grant execute on function public.email_login() to anon, authenticated;
