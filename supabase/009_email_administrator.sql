-- Adresa la care funcția notify trimite un e-mail la fiecare anunț nou. Goală = fără e-mail. Se rulează după 008.
alter table public.push_config add column admin_email text;
