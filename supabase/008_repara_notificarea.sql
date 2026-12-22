-- Repară private.notify din 007: citea new.ad și la tabelele fără acest câmp, deci cererea nu pleca. Se rulează după 007.
create or replace function private.notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c public.push_config;
  r jsonb := to_jsonb(new);
begin
  if tg_table_name = 'messages' and r ->> 'sender' is null then return new; end if;
  select * into c from public.push_config;
  if c.hook_url is null then return new; end if;
  perform net.http_post(
    url := c.hook_url,
    body := case tg_table_name
      when 'ads' then jsonb_build_object('kind', 'ad', 'id', r -> 'id')
      when 'messages' then jsonb_build_object('kind', 'msg', 'id', r -> 'id')
      else jsonb_build_object('kind', 'report', 'id', r -> 'ad') end,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', c.hook_secret));
  return new;
exception when others then
  raise warning 'notify: %', sqlerrm;
  return new;
end $$;
