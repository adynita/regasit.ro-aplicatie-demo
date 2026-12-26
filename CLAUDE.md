# regasit.ro

Aplicație lost & found pentru România. Proprietarul proiectului vorbește română: răspunde în română, simplu. Textele din interfață sunt în română, cu diacritice.

## Concept

- A pornit de la buletine pierdute și a devenit o aplicație pentru toate categoriile: Acte, Animale de companie, Electronice, Chei, Portofele și genți, Alte obiecte.
- Două fluxuri: „Am pierdut” și „Am găsit”. Aplicația le compară și anunță potrivirile.
- Contactul se face prin mesaje în aplicație, fără telefon vizibil.
- Numele aplicației este „regasit.ro”, ales de proprietar (înainte: „Pierdut și găsit”).

## Reguli pentru Acte

Nu le relaxa fără acordul explicit al proprietarului:

- Fără fotografie. Fără nume complet, CNP, serie, număr sau adresă. Doar tipul actului, inițialele, orașul, zona și data.
- Fără mesaje între găsitor și titular. Titularul află doar unde se predă actul.
- Găsitorul alege unde predă actul (poliție sau evidența persoanelor) și confirmă că nu îl dă direct cuiva.

Pentru celelalte categorii, găsitorul pune o întrebare de verificare, iar telefonul, e-mailul și CNP-ul sunt blocate în anunțuri și ascunse în mesaje.

Alegerile concrete (interdicția fotografiilor și a mesajelor la Acte, întrebarea de verificare) au fost propuse de Claude în prototip. Proprietarul nu le-a confirmat încă.

## Baza legală

Verificată prin surse web în decembrie 2026, nu de un jurist:

- Carte de identitate găsită: se predă în 24 de ore la poliție sau la evidența persoanelor (OUG 97/2005, art. 24). Aplicația cere același lucru pentru pașaport și permis, ca regulă proprie.
- Alt bun găsit: se returnează în 10 zile sau, dacă proprietarul nu e cunoscut, se predă poliției din localitate (Codul civil, art. 942).
- Buletin pierdut: act nou în cel mult 15 zile. Furt: anunț la poliție în 24 de ore.
- GDPR: înainte de date reale sunt necesare temei legal, politică de confidențialitate și, probabil, o evaluare de impact (DPIA).

## Cod

- JavaScript simplu, module ES, Vite. Fără framework. `npm run dev`, `npm test`, `npm run build`.
- Două moduri: demo (`public/config.js` lipsă sau gol; modelul e `config.example.js`, totul în localStorage) și live (Supabase). `LIVE` vine din `src/backend.js`, singurul fișier care vorbește cu serverul.
- `supabase/schema.sql` plus fișierele numerotate (`002_…`) sunt sursa bazei de date. Tabelele sunt închise; accesul trece doar prin funcțiile SQL, care repetă regulile din `moderation.js`. Schimbă-le împreună. După lansare, modificările se scriu ca fișiere SQL noi.
- Autorul își poate edita anunțul (`update_ad`, `010`), fără să schimbe tipul; categoria se poate schimba, dar nu spre sau dinspre Acte (`012`). Orice regulă nouă din `publish_ad` se pune și acolo.
- `private.cleanup()` rulează zilnic prin pg_cron (03:17 UTC): anunțuri peste un an, conturi anonime nefolosite peste 30 de zile și conturi cu e-mail nefolosite 24 de luni (`017`, ultima folosire e în `private.account_seen`). Ce e public se hotărăște în `private.is_public`: un act predat sau recuperat iese după 30 de zile (`ads.resolved_at`); aceeași regulă e în `active` din `recipients.js`.
- Publicare: Cloudflare Pages construiește din `main` la fiecare push; setările sunt în README. Netlify (vechea adresă) nu se mai actualizează; `list_ads` pune acolo un anunț despre mutare (`014`), până când adresa poate redirecționa. Pentru schimbări fără efect pe site, începe mesajul de commit cu `[CF-Pages-Skip]`.
- Notificări: triggerele din `007` și `008` cheamă prin pg_net funcția de server `supabase/functions/notify`, care refolosește `matching.js`. Pe Supabase e publicat doar un fișier care o importă din GitHub, la un commit fix: după schimbări în potrivire sau în funcție, publică din nou funcția cu noul commit. Cheile VAPID se creează singure în `push_config` și nu se pun în cod.
- La fiecare anunț nou, modificare (`011`, cel mult unul la 10 minute pe anunț) și raportare, `notify` trimite și un e-mail prin Resend; la anunț nou sau modificat cu potriviri, încă unul cu ele (mesajele dintre utilizatori nu se trimit). Conțin doar tipul, categoria, județul și linkul, fiindcă rămân în Gmail și la Resend după ștergerea anunțului; nu adăuga titlu, inițiale sau descriere. E-mailurile pleacă către `push_config.admin_email`. Cheia e secretul `RESEND_API_KEY` al funcției. Fără domeniu verificat, Resend trimite doar la adresa contului Resend, deci nu poate fi folosit încă pentru utilizatori.
- Sinonimele pentru potriviri sunt în `src/synonyms.js`, pe categorii; după o schimbare, funcția `notify` trebuie republicată. Anunțurile de probă au `ads.demo = true` (`016`) și sunt etichetate „Exemplu”.
- Contul cu e-mail (`015`, `src/account.js`, `#cont`) e opțional, cu cod, fără parolă; apare doar când `push_config.email_login` e `true`. Șabloanele Supabase „Change email address” și „Magic link” trebuie să conțină `{{ .Token }}`. Datele unui cont anonim nu se mută în alt cont doar pe baza identificatorului.
- Anunțurile „Exemplu” (`ads.demo`) stau mereu după cele reale, în chenarul lor, și se numără separat (`adCount` din `src/views/ads.js`). Pe hartă, județul care are doar exemple are cercul gol.
- „Cum funcționează” e deschis pe calculator și strâns pe telefon; după primul anunț propriu e strâns peste tot, dar titlul rămâne și se poate redeschide.
- Domeniul canonic este `https://regasit.ro` (fără www). `public/sitemap.xml` conține doar pagini stabile, nu anunțuri. `robots.txt` nu blochează `/a/`: paginile au `noindex`, iar Google trebuie să le poată citi ca să îl vadă.
- Alertele pe județ (`013`, `area_alerts`, `src/areas.js`) trimit o notificare la fiecare anunț nou din județ.
- CAPTCHA (Turnstile, `src/captcha.js`) rulează doar la crearea contului anonim. Cheia publică e în `push_config.captcha_key`; cheia secretă și pornirea sunt în Supabase, la Auth → Attack Protection.
- Ecranul `#admin` e pentru conturile din tabelul `admins` (adăugate manual, după codul afișat acolo).
- Lista de cuvinte obscene e în `moderation.js` și în `private.is_rude`. Schimbă-le împreună.
- Utilizatorii au conturi anonime Supabase. Răspunsul de verificare stă în `ad_answers` și nu ajunge în browser.
- `src/state.js` ține starea în `app`.
- Fiecare anunț are link direct, `#anunt-<id>`; distribuirea e în `src/share.js`. În modul live linkul e `/a/<id>`: `functions/a` (Cloudflare Pages Functions) dă previzualizarea pentru Facebook și WhatsApp și duce la `#anunt-<id>`. Afișul de printat cu cod QR e la `#afis-<id>` (`src/views/poster.js`).
- Ecranele din `src/views/` scriu HTML ca text. Orice valoare venită de la utilizator trece prin `escapeHtml`.
- Butoanele au `data-a="acțiune"`, iar acțiunile sunt în `ACT` din `src/main.js`. Câmpurile formularului au `data-d`, filtrele `data-f`.
- `matching.js` și `moderation.js` nu depind de pagină și au teste în `test/`. Rulează `npm test` după orice schimbare în ele.

Câmpurile unui anunț: `t` = `l` pierdut sau `f` găsit; `cat` categorie; `title`, `desc`, `county`, `city`, `area`; `date` AAAA-LL-ZZ; `by` autor („Tu” = utilizatorul demo); `q`/`ans` întrebarea și răspunsul de verificare; `ini` inițiale; `place` unde se predă actul; `done` predat; `closed` rezolvat; `pic`/`col` desenul și culoarea; `photo` fotografie (data URL).

Potrivirea cere aceeași categorie, același județ (`county`, cod auto) sau unul vecin (`NEIGHBOURS`; Bucureștiul e legat de Ilfov și de PH, DB, GR, CL, IL) și data găsirii egală cu sau după data pierderii. La Acte se compară tipul și inițialele, la restul cuvintele comune. Altă localitate din județ scade scorul cu 15, un județ vecin cu 25, alt sector din București cu 5. Sectorul e salvat în `city` („București, sectorul 3”); „București” simplu înseamnă sector necunoscut. Pragul este 60 din 95.

Localitățile (`public/localitati/*.json`) sunt generate din SIRUTA (INS, CC BY 4.0, sursa e menționată în „Reguli”) cu `scripts/localitati.py`. Anunțurile „Pe drum” au `via`, plecarea în `county`/`city`, destinația în `county2`/`city2`, cel mult 5 stații intermediare în `stops` și numărul cursei sau firma în `area`. Traseul e linia dreaptă dintre stații, cu 25 km în jur (`kmFromRoute`). `public/coordonate.json` (filtrul „În jur”) vine din OpenStreetMap și rămâne sub ODbL, cu menționarea sursei. Serverul verifică doar codul județului, nu și localitatea.

## Ce lipsește

- Conturi recuperabile și e-mailuri către utilizatori.
- Politica de confidențialitate (`src/views/privacy.js`) e o ciornă neverificată de un jurist. Apare pe site doar când `operator` și `contact` sunt completate în `config.js`. Actualizeaz-o, cu data de sus cu tot, când se schimbă datele păstrate, furnizorii, termenele sau conținutul e-mailurilor.
