-- Notificări, administrare și cuvinte obscene. Se rulează după 006.

-- Cuvinte obscene sau jignitoare. Aceleași reguli ca „isRude” din src/moderation.js.
create or replace function private.is_rude(s text) returns boolean language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(
      translate(private.fold(coalesce(s, '')), '013457@$_', 'oieastas '),
      '\y([a-z])[ .*-]+(?=[a-z]\y)', '\1', 'g'),
    '([a-z])\1+', '\1', 'g')
  ~ '\y(pul[ae]|sugipula|mui[ea]|muist\w*|pizd\w*|fut(u|ui|e|ai|ut\w*|uti)|(in|din|la) cur|curul(ui)?|cacat\w*|coai(e|ele)|curv(a|e|ele|ar|arie|istin\w*)|tarf(a|e|ele)|labagi\w*|bulangi\w*|poponar\w*|gaoz\w*|jidan\w*|bozgor\w*|retardat\w*|idiot\w*|cretin\w*|imbecil\w*|dobitoc\w*|morti(i)? ma[ -]?ti|fuck\w*|bitch\w*|porno?)\y'
$$;

create or replace function private.reject_rude() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'ads' then
    if private.is_rude(concat_ws(E' \n ', new.title, new.descr, new.area, new.q, new.city, new.city2,
      (select string_agg(x ->> 'city', E' \n ') from jsonb_array_elements(new.stops) x))) then
      raise exception 'Anunțul conține cuvinte obscene sau jignitoare. Reformulează-l ca să poți publica.';
    end if;
  elsif new.sender is not null and private.is_rude(new.body) then
    raise exception 'Mesajul conține cuvinte obscene sau jignitoare. Reformulează-l.';
  end if;
  return new;
end $$;
create trigger reject_rude before insert on public.ads for each row execute function private.reject_rude();
create trigger reject_rude before insert on public.messages for each row execute function private.reject_rude();

-- Tabele închise, folosite doar de funcțiile de mai jos și de funcția de server „notify”.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
create table public.push_subs (
  endpoint text primary key check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}={0,2}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{20,30}={0,2}$'),
  created_at timestamptz not null default now()
);
create index on public.push_subs (user_id);
-- Cheile se creează singure, în baza de date. Adresele (hook_url, site) se completează o singură dată, din SQL Editor.
create table public.push_config (
  id boolean primary key default true check (id),
  hook_secret text not null default gen_random_uuid()::text || gen_random_uuid()::text,
  hook_url text,
  site text,
  vapid jsonb
);
insert into public.push_config default values;
alter table public.admins enable row level security;
alter table public.push_subs enable row level security;
alter table public.push_config enable row level security;
revoke all on public.admins, public.push_subs, public.push_config from anon, authenticated;
do $$
begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select on public.ads, public.chats, public.messages, public.admins to service_role;
    grant select, delete on public.push_subs to service_role;
    grant select, update on public.push_config to service_role;
  end if;
  if exists (select from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end $$;

-- Anunță funcția de server. O problemă aici nu oprește niciodată publicarea.
create or replace function private.notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.push_config;
begin
  if tg_table_name = 'messages' and new.sender is null then return new; end if;
  select * into c from public.push_config;
  if c.hook_url is null then return new; end if;
  perform net.http_post(
    url := c.hook_url,
    body := case tg_table_name
      when 'ads' then jsonb_build_object('kind', 'ad', 'id', new.id)
      when 'messages' then jsonb_build_object('kind', 'msg', 'id', new.id)
      else jsonb_build_object('kind', 'report', 'id', new.ad) end,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', c.hook_secret));
  return new;
exception when others then
  raise warning 'notify: %', sqlerrm;
  return new;
end $$;
create trigger notify after insert on public.ads for each row execute function private.notify();
create trigger notify after insert on public.messages for each row execute function private.notify();
create trigger notify after insert on public.reports for each row execute function private.notify();

create or replace function public.push_key() returns text language sql stable security definer set search_path = '' as $$
  select vapid ->> 'publicKey' from public.push_config
$$;

create or replace function public.save_push(sub jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  insert into public.push_subs (endpoint, user_id, p256dh, auth)
  values (sub ->> 'endpoint', me, sub -> 'keys' ->> 'p256dh', sub -> 'keys' ->> 'auth')
  on conflict (endpoint) do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- Cel mult 5 dispozitive de persoană.
  delete from public.push_subs where user_id = me and endpoint not in (
    select endpoint from public.push_subs where user_id = me order by created_at desc limit 5);
exception when check_violation or not_null_violation then
  raise exception 'Browserul tău nu poate primi notificări de la noi.';
end $$;

create or replace function public.remove_push(url text) returns void language sql security definer set search_path = '' as $$
  delete from public.push_subs where endpoint = url and user_id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from public.admins where user_id = auth.uid())
$$;

create or replace function public.admin_ads() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Nu ai acces la administrare.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 't', a.t, 'cat', a.cat, 'title', a.title, 'desc', a.descr, 'county', a.county, 'city', a.city, 'area', a.area,
      'via', a.via, 'county2', a.county2, 'city2', a.city2, 'stops', a.stops, 'date', a.date, 'ini', a.ini, 'q', a.q,
      'place', a.place, 'done', a.done, 'closed', a.closed, 'hidden', a.hidden, 'pic', a.pic, 'col', a.col,
      'hasPhoto', a.photo <> '', 'created', a.created_at,
      'reports', (select count(*) from public.reports r where r.ad = a.id)) order by a.created_at desc), '[]'::jsonb)
    from (select * from public.ads order by created_at desc limit 200) a);
end $$;

create or replace function public.admin_set(ad_id uuid, action text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Nu ai acces la administrare.'; end if;
  if action = 'hide' then update public.ads set hidden = true where id = ad_id;
  elsif action = 'show' then
    update public.ads set hidden = false where id = ad_id;
    delete from public.reports where ad = ad_id;
  elsif action = 'delete' then delete from public.ads where id = ad_id;
  else raise exception 'Acțiune necunoscută.';
  end if;
end $$;

-- Administratorul vede și fotografiile anunțurilor ascunse.
create or replace function public.get_photo(ad_id uuid) returns text language sql stable security definer set search_path = '' as $$
  select photo from public.ads where id = ad_id and (not hidden or owner = auth.uid() or public.is_admin())
$$;

-- Curățarea zilnică nu șterge contul administratorului.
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
    and not exists (select from public.reports where reporter = u.id);
end $$;

revoke execute on function private.is_rude(text), private.reject_rude(), private.notify(), private.cleanup() from public;
revoke execute on function public.push_key(), public.save_push(jsonb), public.remove_push(text), public.is_admin(),
  public.admin_ads(), public.admin_set(uuid, text) from public, anon, authenticated;
grant execute on function public.push_key() to anon, authenticated;
grant execute on function public.save_push(jsonb), public.remove_push(text), public.is_admin(), public.admin_ads(),
  public.admin_set(uuid, text) to authenticated;
-- get_photo e apelată și de vizitatori, dar rulează cu drepturile proprietarului, deci is_admin rămâne închisă pentru ei.
