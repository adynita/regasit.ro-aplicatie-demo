-- Termene de păstrare. Se rulează după 016.
-- 1. Anunțul despre un act predat sau recuperat nu mai e public după 30 de zile (autorul îl vede în continuare).
-- 2. Contul cu e-mail nefolosit 24 de luni se șterge, cu tot ce ține de el.

alter table public.ads add column resolved_at timestamptz;
create function private.mark_resolved() returns trigger language plpgsql set search_path = '' as $$
begin
  new.resolved_at := now();
  return new;
end $$;
revoke execute on function private.mark_resolved() from public;
create trigger mark_resolved before insert or update on public.ads for each row
  when (new.cat = 'acte' and (new.done or new.closed) and new.resolved_at is null)
  execute function private.mark_resolved();
-- Pentru cele deja predate sau recuperate, cele 30 de zile încep acum.
update public.ads set resolved_at = now() where cat = 'acte' and (done or closed);

-- Aceeași regulă e în „active” din supabase/functions/notify/recipients.js.
create function private.is_public(a public.ads) returns boolean language sql stable set search_path = '' as $$
  select not a.hidden and a.created_at > now() - interval '1 year'
    and (a.cat <> 'acte' or a.resolved_at is null or a.resolved_at > now() - interval '30 days')
$$;
revoke execute on function private.is_public(public.ads) from public;

-- Ca în 016, cu private.is_public.
create or replace function public.list_ads() returns jsonb language sql stable security definer set search_path = '' as $$
  select case
    when nullif(current_setting('request.headers', true), '')::jsonb ->> 'origin' = 'https://regasit.netlify.app'
    then jsonb_build_array(jsonb_build_object(
      'id', '00000000-0000-4000-8000-000000000000', 't', 'f', 'cat', 'altele',
      'title', 'Site-ul s-a mutat la regasit.ro',
      'desc', 'Adresa nouă este https://regasit.ro. Scrie-o în bara de adresă a browserului. Pe adresa veche nu se mai pot crea conturi noi, iar anunțurile publicate de aici se administrează în continuare de aici.',
      'county', 'B', 'city', 'București', 'area', 'adresa nouă: regasit.ro', 'via', '', 'county2', '', 'city2', '', 'stops', '[]'::jsonb,
      'date', current_date + 1, 'ini', '', 'q', '', 'place', '', 'done', false, 'closed', false,
      'pic', 'box', 'col', '#c8102e', 'hasPhoto', false, 'mine', false))
    else '[]'::jsonb end
  || coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 't', a.t, 'cat', a.cat, 'title', a.title, 'desc', a.descr, 'county', a.county, 'city', a.city, 'area', case when a.demo and nullif(current_setting('request.headers', true), '')::jsonb ->> 'origin' = 'https://regasit.netlify.app'
      then 'EXEMPLU · ' || a.area else a.area end, 'demo', a.demo,
    'via', a.via, 'county2', a.county2, 'city2', a.city2, 'stops', a.stops,
    'date', a.date, 'ini', a.ini, 'q', '', 'place', a.place, 'done', a.done, 'closed', a.closed,
    'pic', a.pic, 'col', a.col, 'hasPhoto', a.photo <> '', 'mine', a.owner is not distinct from auth.uid()
  )), '[]'::jsonb)
  from (
    select x.* from public.ads x
    where private.is_public(x) or x.owner = auth.uid()
    order by x.created_at desc limit 1000
  ) a
$$;
create or replace function public.share_ad(ad_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('t', a.t, 'title', case when a.demo then 'EXEMPLU – ' else '' end || a.title, 'ini', a.ini, 'desc', a.descr,
    'city', a.city, 'via', a.via, 'city2', a.city2, 'date', a.date, 'closed', a.closed, 'hasPhoto', a.photo <> '')
  from public.ads a where a.id = ad_id and private.is_public(a)
$$;

-- Ultima folosire a contului cu e-mail. Se notează zilnic, fiindcă ieșirea din cont șterge sesiunea și data ei.
create table private.account_seen (
  user_id uuid primary key references auth.users (id) on delete cascade,
  seen_at timestamptz not null
);
create or replace function private.cleanup() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.ads where created_at < now() - interval '1 year';
  delete from auth.users u
  where u.is_anonymous
    and u.created_at < now() - interval '30 days'
    and not exists (select from public.admins where user_id = u.id)
    and not exists (select from public.ads where owner = u.id)
    and not exists (select from public.chats where starter = u.id)
    and not exists (select from public.messages where sender = u.id)
    and not exists (select from public.reports where reporter = u.id)
    and not (exists (select from public.area_alerts where user_id = u.id) and exists (select from public.push_subs where user_id = u.id));

  insert into private.account_seen as s (user_id, seen_at)
  select u.id, greatest(u.created_at, u.last_sign_in_at,
    (select max(greatest(x.updated_at, x.refreshed_at at time zone 'UTC')) from auth.sessions x where x.user_id = u.id))
  from auth.users u where not u.is_anonymous
  on conflict (user_id) do update set seen_at = greatest(s.seen_at, excluded.seen_at);
  -- Anunțurile, conversațiile și alertele active arată că e folosit, orice ar spune data.
  delete from auth.users u using private.account_seen s
  where s.user_id = u.id and not u.is_anonymous
    and s.seen_at < now() - interval '24 months'
    and not exists (select from public.admins where user_id = u.id)
    and not exists (select from public.ads where owner = u.id)
    and not exists (select from public.chats where starter = u.id)
    and not (exists (select from public.area_alerts where user_id = u.id) and exists (select from public.push_subs where user_id = u.id));
end $$;
