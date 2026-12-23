-- Pe adresa veche (Netlify), primul „anunț” spune că site-ul s-a mutat. Nu apare pe adresa nouă. Se rulează după 013.
-- Temporar: după ce adresa veche redirecționează, list_ads poate reveni la varianta din 006.
create or replace function public.list_ads() returns jsonb language sql stable security definer set search_path = '' as $$
  select case
    when nullif(current_setting('request.headers', true), '')::jsonb ->> 'origin' = 'https://regasit.netlify.app'
    then jsonb_build_array(jsonb_build_object(
      'id', '00000000-0000-4000-8000-000000000000', 't', 'f', 'cat', 'altele',
      'title', 'Site-ul s-a mutat la regasit.pages.dev',
      'desc', 'Adresa nouă este https://regasit.pages.dev. Scrie-o în bara de adresă a browserului. Pe adresa veche nu se mai pot crea conturi noi, iar anunțurile publicate de aici se administrează în continuare de aici.',
      'county', 'B', 'city', 'București', 'area', 'adresa nouă: regasit.pages.dev', 'via', '', 'county2', '', 'city2', '', 'stops', '[]'::jsonb,
      'date', current_date + 1, 'ini', '', 'q', '', 'place', '', 'done', false, 'closed', false,
      'pic', 'box', 'col', '#c8102e', 'hasPhoto', false, 'mine', false))
    else '[]'::jsonb end
  || coalesce(jsonb_agg(jsonb_build_object(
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
