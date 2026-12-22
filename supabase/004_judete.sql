-- Județ și localitate în loc de cele 9 orașe. Se rulează după 003.
create or replace function private.county_of(city text) returns text language sql immutable set search_path = '' as $$
  select case city when 'București' then 'B' when 'Cluj-Napoca' then 'CJ' when 'Timișoara' then 'TM' when 'Iași' then 'IS'
    when 'Constanța' then 'CT' when 'Brașov' then 'BV' when 'Craiova' then 'DJ' when 'Sibiu' then 'SB' when 'Oradea' then 'BH' end
$$;
revoke execute on function private.county_of(text) from public;

alter table public.ads add column county text;
update public.ads set county = private.county_of(city);
alter table public.ads alter column county set not null;
alter table public.ads add constraint ads_county_check check (county in ('AB','AR','AG','BC','BH','BN','BT','BV','BR','BZ','CS',
  'CJ','CT','CV','DB','DJ','GL','GJ','HR','HD','IL','IS','IF','MM','MH','MS','NT','OT','PH','SM','SJ','SB','SV','TR','TM','TL',
  'VS','VL','VN','B','CL','GR'));
alter table public.ads drop constraint ads_city_check;
alter table public.ads add constraint ads_city_check check (char_length(city) between 2 and 80);

create or replace function public.list_ads() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 't', a.t, 'cat', a.cat, 'title', a.title, 'desc', a.descr, 'county', a.county, 'city', a.city, 'area', a.area,
    'date', a.date, 'ini', a.ini, 'q', '', 'place', a.place, 'done', a.done, 'closed', a.closed,
    'pic', a.pic, 'col', a.col, 'hasPhoto', a.photo <> '', 'mine', a.owner is not distinct from auth.uid()
  )), '[]'::jsonb)
  from (
    select * from public.ads
    where (not hidden and created_at > now() - interval '1 year') or owner = auth.uid()
    order by created_at desc limit 1000
  ) a
$$;

create or replace function public.publish_ad(a jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.uid();
  new_id uuid;
  acte boolean := a ->> 'cat' = 'acte';
  found_it boolean := a ->> 't' = 'f';
  g text;
begin
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if (select count(*) from public.ads where owner = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Poți publica cel mult 10 anunțuri pe zi.';
  end if;
  if (a ->> 'date')::date > current_date + 1 then raise exception 'Alege o dată din trecut sau ziua de azi.'; end if;
  g := concat_ws(E' \n ', a ->> 'title', a ->> 'desc', a ->> 'area', a ->> 'ini', a ->> 'q', a ->> 'city');
  perform private.check_text(g, a ->> 'cat');
  if found_it and not acte and char_length(trim(coalesce(a ->> 'ans', ''))) < 2 then
    raise exception 'Scrie un răspuns de verificare de cel puțin două caractere.';
  end if;
  delete from public.ads where created_at < now() - interval '1 year';
  insert into public.ads (owner, t, cat, title, descr, county, city, area, date, ini, q, place, done, pic, col, photo)
  values (me, a ->> 't', a ->> 'cat', trim(a ->> 'title'), trim(coalesce(a ->> 'desc', '')),
    coalesce(a ->> 'county', private.county_of(a ->> 'city')), trim(a ->> 'city'),
    trim(a ->> 'area'), (a ->> 'date')::date, coalesce(a ->> 'ini', ''),
    case when found_it and not acte then trim(coalesce(a ->> 'q', '')) else '' end,
    case when found_it and acte then coalesce(a ->> 'place', '') else '' end,
    found_it and acte and coalesce((a ->> 'done')::boolean, false),
    a ->> 'pic', a ->> 'col', coalesce(a ->> 'photo', ''))
  returning id into new_id;
  if found_it and not acte then
    insert into public.ad_answers values (new_id, trim(a ->> 'ans'));
  end if;
  return new_id;
exception when check_violation or not_null_violation then
  raise exception 'Anunțul nu respectă regulile. Verifică toate câmpurile.';
end $$;
