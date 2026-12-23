-- Alerte pe județ, datele pentru previzualizarea linkurilor și cheia publică Turnstile. Se rulează după 012.

-- Județele pentru care cineva vrea notificări la fiecare anunț nou.
create table public.area_alerts (
  user_id uuid not null references auth.users (id) on delete cascade,
  county text not null check (county ~ '^[A-Z]{1,2}$'),
  primary key (user_id, county)
);
create index on public.area_alerts (county);
alter table public.area_alerts enable row level security;
revoke all on public.area_alerts from anon, authenticated;
do $$
begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant select on public.area_alerts to service_role;
  end if;
end $$;

create or replace function public.my_areas() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(county order by county), '[]'::jsonb) from public.area_alerts where user_id = auth.uid()
$$;

create or replace function public.set_area(code text, wanted boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  if not wanted then
    delete from public.area_alerts where user_id = me and county = code;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext(me::text));
  if (select count(*) from public.area_alerts where user_id = me and county <> code) >= 5 then
    raise exception 'Poți urmări cel mult 5 județe. Oprește una dintre alerte.';
  end if;
  insert into public.area_alerts values (me, code) on conflict do nothing;
exception when check_violation or not_null_violation then
  raise exception 'Județul nu există.';
end $$;

-- Ce vede Facebook sau WhatsApp despre un anunț distribuit: doar ce e deja public.
create or replace function public.share_ad(ad_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('t', a.t, 'title', a.title, 'ini', a.ini, 'desc', a.descr, 'city', a.city, 'via', a.via, 'city2', a.city2,
    'date', a.date, 'closed', a.closed, 'hasPhoto', a.photo <> '')
  from public.ads a where a.id = ad_id and not a.hidden and a.created_at > now() - interval '1 year'
$$;

-- Cheia publică („site key”) Cloudflare Turnstile. Goală = fără verificare. Cheia secretă stă doar în setările Supabase Auth.
alter table public.push_config add column captcha_key text;
create or replace function public.captcha_key() returns text language sql stable security definer set search_path = '' as $$
  select captcha_key from public.push_config
$$;

-- Contul care primește alerte pe un dispozitiv nu e „nefolosit”.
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
end $$;

revoke execute on function public.my_areas(), public.set_area(text, boolean), public.share_ad(uuid), public.captcha_key() from public, anon, authenticated;
grant execute on function public.my_areas(), public.set_area(text, boolean) to authenticated;
grant execute on function public.share_ad(uuid), public.captcha_key() to anon, authenticated;
