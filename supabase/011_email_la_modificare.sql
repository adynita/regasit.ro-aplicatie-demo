-- E-mail către administrator când autorul schimbă conținutul unui anunț. Se rulează după 010,
-- după publicarea funcției notify care știe de „edit”.
-- Cel mult un e-mail la 10 minute pentru același anunț, ca limita zilnică să nu poată fi consumată prin modificări repetate.
alter table public.ads add column edit_mail_at timestamptz;

create function private.notify_edit() returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.push_config;
begin
  if old.edit_mail_at > now() - interval '10 minutes' then return new; end if;
  select * into c from public.push_config;
  if c.hook_url is null then return new; end if;
  update public.ads set edit_mail_at = now() where id = new.id;
  perform net.http_post(
    url := c.hook_url,
    body := jsonb_build_object('kind', 'edit', 'id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', c.hook_secret));
  return new;
exception when others then
  raise warning 'notify_edit: %', sqlerrm;
  return new;
end $$;
revoke execute on function private.notify_edit() from public;

create trigger notify_edit after update on public.ads for each row
  when ((old.title, old.descr, old.county, old.city, old.area, old.via, old.county2, old.city2, old.stops, old.date, old.ini, old.q, old.place, old.photo)
    is distinct from
    (new.title, new.descr, new.county, new.city, new.area, new.via, new.county2, new.city2, new.stops, new.date, new.ini, new.q, new.place, new.photo))
  execute function private.notify_edit();
