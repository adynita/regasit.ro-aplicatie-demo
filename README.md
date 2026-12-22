# regasit.ro

Aplicație lost & found pentru România: publici un anunț „Am pierdut” sau „Am găsit”, iar aplicația caută potriviri.

Fără `public/config.js` completat, pornește în modul demo: anunțuri inventate, păstrate doar în browser. Cu el completat, anunțurile stau într-o bază de date Supabase și le vede toată lumea.

## Activarea bazei de date

1. Creează un proiect gratuit pe supabase.com, într-o regiune din UE.
2. În **SQL Editor**, lipește tot conținutul din `supabase/schema.sql` și apasă **Run**, o singură dată. Apoi rulează la fel fișierele numerotate, în ordine (`002_…`).
3. În setările **Authentication**, activează **Anonymous sign-ins**.
4. Copiază `config.example.js` ca `public/config.js` și pune acolo Project URL și cheia **publishable**. Fișierul nu se salvează în Git. Nu folosi cheia `secret` sau `service_role`.
5. Pune site-ul online.

Moderare: în **Table Editor**, tabelul `ads`, coloana `hidden` ascunde un anunț. După trei raportări se ascunde singur; `reports` arată raportările.

## Pornire

Ai nevoie de [Node.js](https://nodejs.org) 22.12 sau mai nou (merge și 20.19+).

```bash
npm install
npm run dev
```

Deschide adresa afișată în terminal, de obicei `http://localhost:5173`.

| Comandă | Ce face |
| --- | --- |
| `npm run dev` | pornește aplicația și o reîncarcă la fiecare modificare |
| `npm test` | verifică potrivirile și regulile de moderare |
| `npm run build` | creează varianta de pus online, în `dist/` |
| `npm run preview` | pornește local varianta din `dist/` |

## Continuă în Claude Code

1. Clonează repository-ul.
2. În aplicația Claude pentru calculator, deschide **Code**, alege mediul **Local**, apoi **Open folder…** și selectează folderul proiectului.
3. Scrie, de exemplu: „Pornește aplicația și arată-mi-o”.

În terminal poți intra în folder și rula `claude`. Contextul proiectului este în `CLAUDE.md`, pe care Claude Code îl citește singur.

## Unde găsești lucrurile

| Fișier | Conținut |
| --- | --- |
| `src/views/` | ecranele: anunțuri, potriviri, formular, detalii, mesaje, reguli |
| `src/matching.js` | cum se calculează potrivirile |
| `src/moderation.js` | ce date personale sunt blocate sau ascunse |
| `src/backend.js` | legătura cu baza de date |
| `supabase/schema.sql` | tabelele și regulile de pe server |
| `config.example.js` → `public/config.js` | adresa și cheia Supabase |
| `src/state.js` | starea aplicației și salvarea în browser |
| `src/demo-data.js` | anunțurile inventate |
| `src/constants.js` | categorii, orașe, tipuri de acte, harta |
| `src/art.js` | desenele obiectelor |
| `src/styles.css` | aspectul |
| `src/router.js`, `src/main.js` | navigarea și butoanele |

Conturul hărții provine din Natural Earth (domeniu public).

## Publicare pe Cloudflare Pages

Proiect Pages legat de acest depozit: comanda `npm run build`, folderul `dist`, ramura `main`. Variabila `REGASIT_CONFIG` ține un JSON cu `url`, `key` (cheia publishable), `operator` și `contact`. După schimbarea adresei, actualizează `push_config.site` în baza de date.
