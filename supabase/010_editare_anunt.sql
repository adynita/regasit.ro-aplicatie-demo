-- Autorul își poate corecta anunțul. Tipul (pierdut/găsit) și categoria nu se schimbă. Se rulează după 009.
-- Lipsă sau gol înseamnă „păstrează” pentru întrebare și răspuns; fotografia se păstrează dacă lipsește din cerere.

-- Filtrul de cuvinte se aplică și la modificare.
drop trigger reject_rude on public.ads;
create trigger reject_rude before insert or update of title, descr, area, q, city, city2, stops on public.ads
  for each row execute function private.reject_rude();

create function public.update_ad(ad_id uuid, a jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.uid();
  old public.ads;
  acte boolean;
  found_it boolean;
  new_q text := trim(coalesce(a ->> 'q', ''));
  new_ans text := trim(coalesce(a ->> 'ans', ''));
  s jsonb;
begin
  select * into old from public.ads where id = ad_id and owner = me and not closed for update;
  if not found then raise exception 'Anunțul nu există, e închis sau nu e al tău.'; end if;
  acte := old.cat = 'acte';
  found_it := old.t = 'f';
  if (a ->> 'date')::date > current_date + 1 then raise exception 'Alege o dată din trecut sau ziua de azi.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('county', x ->> 'county', 'city', trim(x ->> 'city')) order by n), '[]'::jsonb)
    into s from jsonb_array_elements(coalesce(a -> 'stops', '[]'::jsonb)) with ordinality t(x, n);
  perform private.check_text(concat_ws(E' \n ', a ->> 'title', a ->> 'desc', a ->> 'area', a ->> 'ini', new_q, a ->> 'city', a ->> 'city2',
    (select string_agg(x ->> 'city', E' \n ') from jsonb_array_elements(s) x)), old.cat);
  if found_it and not acte then
    if new_q <> '' and new_ans = '' then raise exception 'Scrie și răspunsul la noua întrebare de verificare.'; end if;
    if new_ans <> '' and char_length(new_ans) < 2 then
      raise exception 'Scrie un răspuns de verificare de cel puțin două caractere.';
    end if;
  end if;
  update public.ads set
    title = trim(a ->> 'title'), descr = trim(coalesce(a ->> 'desc', '')),
    county = coalesce(a ->> 'county', private.county_of(a ->> 'city')), city = trim(a ->> 'city'), area = trim(a ->> 'area'),
    via = coalesce(a ->> 'via', ''), county2 = coalesce(a ->> 'county2', ''), city2 = trim(coalesce(a ->> 'city2', '')), stops = s,
    date = (a ->> 'date')::date, ini = coalesce(a ->> 'ini', ''),
    q = case when found_it and not acte and new_q <> '' then new_q else old.q end,
    place = case when found_it and acte then coalesce(a ->> 'place', '') else '' end,
    done = found_it and acte and (old.done or coalesce((a ->> 'done')::boolean, false)),
    pic = a ->> 'pic', col = a ->> 'col',
    photo = case when a ? 'photo' then coalesce(a ->> 'photo', '') else old.photo end
  where id = ad_id;
  if found_it and not acte and new_ans <> '' then
    update public.ad_answers set ans = new_ans where ad = ad_id;
  end if;
exception when check_violation or not_null_violation or invalid_parameter_value then
  raise exception 'Anunțul nu respectă regulile. Verifică toate câmpurile.';
end $$;

revoke execute on function public.update_ad(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.update_ad(uuid, jsonb) to authenticated;
