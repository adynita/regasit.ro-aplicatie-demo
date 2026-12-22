-- Stații intermediare la anunțurile „Pe drum”: listă de {county, city}, în ordine. Se rulează după 005.
create or replace function private.valid_stops(s jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(s) = 'array' and jsonb_array_length(s) <= 5 and not exists (
    select from jsonb_array_elements(s) x
    where coalesce(char_length(x ->> 'city'), 0) not between 2 and 80
      or coalesce(x ->> 'county', '') not in ('AB','AR','AG','BC','BH','BN','BT','BV','BR','BZ','CS','CJ','CT','CV','DB','DJ','GL',
        'GJ','HR','HD','IL','IS','IF','MM','MH','MS','NT','OT','PH','SM','SJ','SB','SV','TR','TM','TL','VS','VL','VN','B','CL','GR'))
$$;
revoke execute on function private.valid_stops(jsonb) from public;
alter table public.ads add column stops jsonb not null default '[]';
alter table public.ads add constraint ads_stops_check check (private.valid_stops(stops) and (via <> '' or stops = '[]'));

create or replace function public.list_ads() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 't', a.t, 'cat', a.cat, 'title', a.title, 'desc', a.descr, 'county', a.county, 'city', a.city, 'area', a.area,
    'via', a.via, 'county2', a.county2, 'city2', a.city2, 'stops', a.stops,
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
  s jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if (select count(*) from public.ads where owner = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Poți publica cel mult 10 anunțuri pe zi.';
  end if;
  if (a ->> 'date')::date > current_date + 1 then raise exception 'Alege o dată din trecut sau ziua de azi.'; end if;
  -- Păstrează doar județul și localitatea fiecărei stații, în ordine.
  select coalesce(jsonb_agg(jsonb_build_object('county', x ->> 'county', 'city', trim(x ->> 'city')) order by n), '[]'::jsonb)
    into s from jsonb_array_elements(coalesce(a -> 'stops', '[]'::jsonb)) with ordinality t(x, n);
  g := concat_ws(E' \n ', a ->> 'title', a ->> 'desc', a ->> 'area', a ->> 'ini', a ->> 'q', a ->> 'city', a ->> 'city2',
    (select string_agg(x ->> 'city', E' \n ') from jsonb_array_elements(s) x));
  perform private.check_text(g, a ->> 'cat');
  if found_it and not acte and char_length(trim(coalesce(a ->> 'ans', ''))) < 2 then
    raise exception 'Scrie un răspuns de verificare de cel puțin două caractere.';
  end if;
  delete from public.ads where created_at < now() - interval '1 year';
  insert into public.ads (owner, t, cat, title, descr, county, city, area, via, county2, city2, stops, date, ini, q, place, done, pic, col, photo)
  values (me, a ->> 't', a ->> 'cat', trim(a ->> 'title'), trim(coalesce(a ->> 'desc', '')),
    coalesce(a ->> 'county', private.county_of(a ->> 'city')), trim(a ->> 'city'), trim(a ->> 'area'),
    coalesce(a ->> 'via', ''), coalesce(a ->> 'county2', ''), trim(coalesce(a ->> 'city2', '')), s,
    (a ->> 'date')::date, coalesce(a ->> 'ini', ''),
    case when found_it and not acte then trim(coalesce(a ->> 'q', '')) else '' end,
    case when found_it and acte then coalesce(a ->> 'place', '') else '' end,
    found_it and acte and coalesce((a ->> 'done')::boolean, false),
    a ->> 'pic', a ->> 'col', coalesce(a ->> 'photo', ''))
  returning id into new_id;
  if found_it and not acte then
    insert into public.ad_answers values (new_id, trim(a ->> 'ans'));
  end if;
  return new_id;
exception when check_violation or not_null_violation or invalid_parameter_value then
  raise exception 'Anunțul nu respectă regulile. Verifică toate câmpurile.';
end $$;
