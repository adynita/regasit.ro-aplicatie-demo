-- regasit.ro: baza de date. Se rulează o singură dată, în Supabase > SQL Editor.
-- Tabelele nu pot fi citite direct din browser. Tot accesul trece prin funcțiile de la final.
begin;

create schema if not exists private;
revoke all on schema private from public;

create table public.ads (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users (id) on delete cascade,
  t text not null check (t in ('l', 'f')),
  cat text not null check (cat in ('acte', 'animale', 'electronice', 'chei', 'portofele', 'altele')),
  title text not null check (char_length(title) between 3 and 70),
  descr text not null default '' check (char_length(descr) <= 400),
  city text not null check (char_length(city) between 2 and 40),
  area text not null check (char_length(area) between 1 and 50),
  date date not null,
  ini text not null default '',
  q text not null default '' check (char_length(q) <= 100),
  place text not null default '',
  done boolean not null default false,
  closed boolean not null default false,
  hidden boolean not null default false, -- ascuns de moderare
  pic text not null check (pic in ('cat', 'dog', 'phones', 'phone', 'key', 'wallet', 'bag', 'umb', 'gls', 'id', 'box')),
  col text not null check (col ~ '^#[0-9a-f]{6}$'),
  photo text not null default '' check (
    photo = '' or (char_length(photo) <= 300000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')
  ),
  created_at timestamptz not null default now(),
  -- Regulile pentru acte: fără fotografie și fără întrebare, doar tip, inițiale și locul predării.
  check (
    cat <> 'acte' or (
      photo = '' and q = ''
      and title in ('Carte de identitate', 'Pașaport', 'Permis de conducere')
      and ini ~ '^[^0-9 .<>]\.( [^0-9 .<>]\.){1,3}$'
      and (t = 'l' or place in ('Unitate de poliție', 'Evidența persoanelor'))
    )
  ),
  check (cat = 'acte' or (ini = '' and place = '' and char_length(descr) >= 8 and (t = 'l' or q <> '')))
);
create index on public.ads (created_at desc);
create index on public.ads (owner);

-- Răspunsul de verificare stă separat și nu e trimis niciodată în browser.
create table public.ad_answers (
  ad uuid primary key references public.ads (id) on delete cascade,
  ans text not null check (char_length(ans) between 2 and 40)
);

create table public.chats (
  id uuid primary key default gen_random_uuid(),
  ad uuid not null references public.ads (id) on delete cascade,
  starter uuid not null references auth.users (id) on delete cascade,
  verified boolean not null,
  tries int not null default 0,
  created_at timestamptz not null default now(),
  unique (ad, starter)
);
create index on public.chats (starter);

create table public.messages (
  id bigint generated always as identity primary key,
  chat uuid not null references public.chats (id) on delete cascade,
  sender uuid, -- null = mesaj de la aplicație
  body text not null check (char_length(body) between 1 and 700),
  created_at timestamptz not null default now()
);
create index on public.messages (chat, id);
create index on public.messages (sender, created_at);

create table public.reports (
  ad uuid not null references public.ads (id) on delete cascade,
  reporter uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (ad, reporter)
);

alter table public.ads enable row level security;
alter table public.ad_answers enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;
revoke all on public.ads, public.ad_answers, public.chats, public.messages, public.reports from anon, authenticated;

-- Ajutătoare ---------------------------------------------------------------

create function private.uid() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Reîncarcă pagina și încearcă din nou.'; end if;
  return auth.uid();
end $$;

create function private.fold(s text) returns text language sql immutable set search_path = '' as $$
  select lower(translate(normalize(s, NFC), 'ăâîșțşţĂÂÎȘȚŞŢ', 'aaiststAAISTST'))
$$;

-- Aceleași reguli ca în src/moderation.js.
create function private.check_text(s text, cat text) returns void language plpgsql immutable set search_path = '' as $$
begin
  if s ~ '(?<!\d)[1-9](?:[ .-]?\d){12}(?!\d)' then
    raise exception 'Pare că ai scris un CNP. Șterge-l ca să poți publica.';
  end if;
  if cat = 'acte' and (s ~* '\y[A-Z]{2}[ .-]?\d{6}\y' or s ~ '\d{6,}') then
    raise exception 'Pare că ai scris seria sau numărul actului. Șterge-le ca să poți publica.';
  end if;
  if s ~ '\d(?:[ ./()-]{0,2}\d){8,13}' or s ~* '[^\s@]+@[^\s@]+\.[a-z]{2,}' then
    raise exception 'Nu pune telefonul sau e-mailul în anunț. Vei fi contactat prin mesaje în aplicație.';
  end if;
end $$;

create function private.mask(s text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(regexp_replace(s,
    '(?<!\d)[1-9](?:[ .-]?\d){12}(?!\d)', '[CNP ascuns]', 'g'),
    '(?:\+|00)?\d(?:[ ./()-]{0,2}\d){8,13}', '[telefon ascuns]', 'g'),
    '[^\s@]+@[^\s@]+\.[a-z]{2,}', '[e-mail ascuns]', 'gi')
$$;

-- Funcțiile apelate de aplicație --------------------------------------------

create function public.list_ads() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 't', a.t, 'cat', a.cat, 'title', a.title, 'desc', a.descr, 'city', a.city, 'area', a.area,
    'date', a.date, 'ini', a.ini, 'q', '', 'place', a.place, 'done', a.done, 'closed', a.closed,
    'pic', a.pic, 'col', a.col, 'hasPhoto', a.photo <> '', 'mine', a.owner is not distinct from auth.uid()
  )), '[]'::jsonb)
  from (
    select * from public.ads
    where (not hidden and created_at > now() - interval '1 year') or owner = auth.uid()
    order by created_at desc limit 1000
  ) a
$$;

create function public.get_photo(ad_id uuid) returns text language sql stable security definer set search_path = '' as $$
  select photo from public.ads where id = ad_id and (not hidden or owner = auth.uid())
$$;

create function public.publish_ad(a jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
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
  insert into public.ads (owner, t, cat, title, descr, city, area, date, ini, q, place, done, pic, col, photo)
  values (me, a ->> 't', a ->> 'cat', trim(a ->> 'title'), trim(coalesce(a ->> 'desc', '')), a ->> 'city',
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

create function public.set_ad(ad_id uuid, action text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  if action = 'handed' then update public.ads set done = true where id = ad_id and owner = me and cat = 'acte' and t = 'f';
  elsif action = 'close' then update public.ads set closed = true where id = ad_id and owner = me;
  elsif action = 'delete' then delete from public.ads where id = ad_id and owner = me;
  else raise exception 'Acțiune necunoscută.';
  end if;
  if not found then raise exception 'Anunțul nu există sau nu e al tău.'; end if;
end $$;

-- La trei raportări de la persoane diferite, anunțul e ascuns până îl verifici tu.
create function public.report_ad(ad_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  if not exists (select from public.ads where id = ad_id and owner <> me) then return; end if;
  insert into public.reports (ad, reporter) values (ad_id, me) on conflict do nothing;
  if (select count(*) from public.reports where ad = ad_id) >= 3 then
    update public.ads set hidden = true where id = ad_id;
  end if;
end $$;

create function public.start_chat(ad_id uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.uid();
  a public.ads;
  c uuid;
begin
  select * into a from public.ads where id = ad_id and not hidden and not closed;
  if not found then raise exception 'Anunțul nu mai este activ.'; end if;
  if a.cat = 'acte' then raise exception 'La acte nu există mesaje. Actul se ridică de unde a fost predat.'; end if;
  if a.owner = me then raise exception 'Acesta este anunțul tău.'; end if;
  select id into c from public.chats where ad = ad_id and starter = me;
  if found then return c; end if;
  if (select count(*) from public.chats where starter = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Ai început prea multe conversații azi.';
  end if;
  insert into public.chats (ad, starter, verified) values (ad_id, me, a.t = 'l')
    on conflict (ad, starter) do nothing returning id into c;
  if c is null then
    select id into c from public.chats where ad = ad_id and starter = me;
    return c;
  end if;
  insert into public.messages (chat, body) values (c, case when a.t = 'f'
    then 'Întrebare de verificare de la găsitor: ' || a.q
    else 'Nu spune toate detaliile obiectului. Cere-i proprietarului să descrie ceva ce nu apare în anunț.' end);
  return c;
end $$;

create function public.send_message(chat_id uuid, body text) returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.uid();
  c public.chats;
  a public.ads;
  txt text := trim(body);
  masked text;
begin
  select * into c from public.chats where id = chat_id for update;
  if not found then raise exception 'Conversația nu mai există.'; end if;
  select * into a from public.ads where id = c.ad;
  if me <> c.starter and me <> a.owner then raise exception 'Conversația nu mai există.'; end if;
  if a.hidden then raise exception 'Anunțul este în verificare la moderare.'; end if;
  if txt is null or char_length(txt) not between 1 and 500 then raise exception 'Mesajul trebuie să aibă între 1 și 500 de caractere.'; end if;
  if not c.verified and c.tries >= 3 then raise exception 'Conversația este blocată după trei răspunsuri greșite.'; end if;
  if (select count(*) from public.messages m where m.sender = me and m.created_at > now() - interval '1 minute') >= 15 then
    raise exception 'Trimiți mesaje prea repede. Așteaptă un minut.';
  end if;
  if not c.verified and me = c.starter and char_length(txt) > 60 then
    raise exception 'Răspunde scurt la întrebare, în cel mult 60 de caractere.';
  end if;
  masked := private.mask(txt);
  insert into public.messages (chat, sender, body) values (chat_id, me, masked);
  if masked <> txt then
    insert into public.messages (chat, body) values (chat_id, 'Am ascuns datele personale din mesaj. Continuați discuția aici.');
  end if;
  if not c.verified and me = c.starter then
    if strpos(private.fold(txt), private.fold((select ans from public.ad_answers where ad = a.id))) > 0 then
      update public.chats set verified = true where id = chat_id;
      insert into public.messages (chat, body) values (chat_id, 'Răspuns corect. Acum puteți stabili predarea.');
    else
      update public.chats set tries = tries + 1 where id = chat_id;
      insert into public.messages (chat, body) values (chat_id, case when c.tries + 1 >= 3
        then 'Trei răspunsuri greșite. Conversația a fost blocată.'
        else 'Răspunsul nu se potrivește. Mai încearcă.' end);
    end if;
  end if;
end $$;

create function public.my_chats() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'ad', c.ad,
    'who', case when a.t = 'f' then case when c.starter = auth.uid() then 'Găsitorul' else 'Posibil proprietar' end
                else case when c.starter = auth.uid() then 'Proprietarul' else 'Posibil găsitor' end end,
    'wait', not c.verified and c.starter = auth.uid(),
    'blocked', not c.verified and c.tries >= 3,
    'ms', (select coalesce(jsonb_agg(jsonb_build_array(
        case when m.sender is null then 'sys' when m.sender = auth.uid() then 'me' else 'x' end, m.body) order by m.id), '[]'::jsonb)
      from public.messages m where m.chat = c.id)
  ) order by (select max(m.id) from public.messages m where m.chat = c.id) desc), '[]'::jsonb)
  from public.chats c join public.ads a on a.id = c.ad
  where auth.uid() in (c.starter, a.owner)
$$;

create function public.delete_my_data() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  delete from public.ads where owner = me;
  delete from public.chats where starter = me;
  delete from public.reports where reporter = me;
end $$;

-- Vizitatorii pot doar citi anunțurile. Restul cere sesiune (creată automat, anonim).
revoke execute on all functions in schema private from public;
revoke execute on function public.list_ads(), public.get_photo(uuid), public.publish_ad(jsonb), public.set_ad(uuid, text),
  public.report_ad(uuid), public.start_chat(uuid), public.send_message(uuid, text), public.my_chats(), public.delete_my_data()
  from public, anon, authenticated;
grant execute on function public.list_ads(), public.get_photo(uuid) to anon, authenticated;
grant execute on function public.publish_ad(jsonb), public.set_ad(uuid, text), public.report_ad(uuid), public.start_chat(uuid),
  public.send_message(uuid, text), public.my_chats(), public.delete_my_data() to authenticated;

commit;
