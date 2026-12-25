import { CONTACT, OPERATOR } from "../backend.js";
import { $, escapeHtml } from "../utils.js";

// Se afișează public doar după completarea câmpurilor operator și contact din config.js.
export const HAS_POLICY = !!(OPERATOR && CONTACT);
const ul = (...x) => `<ul>${x.map((i) => `<li>${i}</li>`).join("")}</ul>`;
// Pe telefon rândurile devin blocuri, iar data-l ține locul capului de tabel.
const table = (head, rows) =>
  `<table class="pol"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c, i) => (i ? `<td data-l="${head[i]}">${c}</td>` : `<th scope="row">${c}</th>`)).join("")}</tr>`)
    .join("")}</tbody></table>`;
const link = (url, text) => `<a href="${url}">${text}</a>`;

export const policyHtml = (operator, contact) => {
  const o = escapeHtml(operator),
    c = escapeHtml(contact);
  // wide = secțiunea ocupă toată lățimea paginii
  const s = (t, body, wide) => `<section${wide ? ' class="wide"' : ""}><h3>${t}</h3>${body}</section>`;
  return `<h2>Politica de confidențialitate</h2><p class="mut" style="margin-top:8px">Ultima actualizare: 26 decembrie 2026</p><div class="rules">${[
    s(
      "Cine răspunde de date",
      `<p>Operatorul site-ului regasit.ro este ${o}. Pentru orice întrebare sau cerere despre date, scrie la ${c}.</p>`,
    ),
    s(
      "Pe scurt",
      ul(
        "Anunțurile sunt publice. Mesajele nu sunt.",
        "Nu îți cerem numele sau telefonul. Adresa de e-mail este opțională.",
        "Pentru acte publicăm doar tipul, inițialele, locul și data, fără fotografie.",
        "Un anunț stă cel mult un an și îl poți șterge oricând.",
        "Nu vindem datele și nu afișăm reclame.",
      ),
    ),
    s(
      "Ce date folosim",
      ul(
        "<b>Anunțul:</b> categoria, titlul, descrierea, județul, localitatea, zona, data și fotografia, dacă adaugi una. La anunțurile „Pe drum”: mijlocul de transport, plecarea, stațiile, destinația și, dacă le scrii, numărul cursei sau firma. Micșorăm fotografia în browserul tău, iar informațiile ascunse în fișier, cum ar fi locul GPS, nu ajung la noi.",
        "<b>La acte:</b> tipul actului, inițialele titularului, județul, localitatea, zona, data, detaliile despre loc și unde se predă actul. Fotografiile sunt oprite.",
        "<b>Verificarea:</b> întrebarea și răspunsul corect scrise de cel care a găsit obiectul.",
        "<b>Mesajele și raportările</b> trimise în aplicație.",
        "<b>Contul fără nume:</b> un cod unic, creat automat când publici, scrii, raportezi, pornești notificările sau ceri cont cu e-mail. Leagă între ele anunțurile și mesajele tale. Nu îți spune numele, dar este o dată personală (un pseudonim). Nu apare pe site.",
        "<b>Adresa IP, tipul browserului și data ultimei folosiri</b>, păstrate lângă cont, pentru securitate și pentru ștergerea conturilor nefolosite.",
        "<b>Adresa de e-mail</b>, doar dacă alegi să îți păstrezi contul. Nu apare pe site.",
        "<b>Notificările</b>, doar dacă le pornești: adresa de notificare și cheile create de browser, plus județele urmărite.",
        "<b>E-mailurile pe care ni le trimiți:</b> adresa ta și ce scrii.",
        "<b>Jurnalele tehnice:</b> adresa IP, localitatea aproximativă dedusă din ea, browserul, pagina sau funcția cerută și codul contului.",
      ) +
        "<p>Primim aceste date de la tine și de la browserul tău. Dacă un anunț conține date despre altcineva, le primim de la cel care l-a publicat.</p>",
    ),
    s(
      "Dacă inițialele tale apar într-un anunț",
      "<p>Cine găsește sau pierde un act poate publica un anunț cu tipul actului și inițialele titularului. Dacă ești titularul, nu avem datele tale direct de la tine și nu știm cine ești, deci nu te putem anunța personal.</p>" +
        ul(
          "<b>Ce apare:</b> tipul actului, inițialele, județul, localitatea, zona, data și, la un act găsit, unde se predă.",
          "<b>Sursa:</b> persoana care a publicat anunțul.",
          "<b>De ce:</b> ca să îți poți recupera actul. Temeiul este interesul legitim al tău și al celui care l-a găsit (art. 6 alin. 1 lit. f GDPR).",
          "<b>Cine vede:</b> oricine, fără cont. Inițialele apar și pe afiș și în linkurile distribuite.",
          "<b>Cât timp:</b> până când autorul șterge anunțul, dar cel mult un an de la publicare. După ce actul este marcat predat sau recuperat, anunțul nu mai este public după 30 de zile; îl mai văd doar autorul și administratorul.",
          `<b>Cum îl scoți:</b> cel mai sigur, scrie la ${c} cu linkul anunțului. Poți apăsa și „Raportează”, ca administratorul să verifice anunțul. Nu ai nevoie de cont cu e-mail și nu trebuie să ne trimiți o copie a actului.`,
        ),
    ),
    s(
      "De ce folosim datele și în ce temei",
      table(
        ["Scop", "Date", "Temei (GDPR)"],
        [
          ["Publicăm anunțul, căutăm potriviri, transmitem mesajele, păstrăm contul cu e-mail", "Anunțul, verificarea, mesajele, contul, e-mailul", "Serviciul cerut de tine: art. 6 alin. 1 lit. b"],
          ["Îți trimitem notificări și alerte pe județ", "Adresa de notificare, cheile, județele", "Consimțământul tău: art. 6 alin. 1 lit. a"],
          ["Ajutăm titularul unui act să îl recupereze", "Tipul actului, inițialele, locul, data", "Interes legitim: art. 6 alin. 1 lit. f"],
          ["Moderăm anunțurile, oprim abuzurile și roboții, protejăm site-ul, anunțăm administratorul prin e-mail", "Anunțul, raportările, IP-ul, browserul, jurnalele", "Interes legitim: art. 6 alin. 1 lit. f"],
          ["Răspundem la mesajele trimise la contact", "Adresa ta și mesajul", "Interes legitim: art. 6 alin. 1 lit. f. La cererile despre date, obligația legală: lit. c"],
          ["Vedem cum este folosit site-ul", "Statistici despre vizite, adunate", "Interes legitim: art. 6 alin. 1 lit. f"],
        ],
      ) +
        "<p>Legea nu te obligă să ne dai date. Fără câmpurile obligatorii din formular nu putem publica anunțul, iar fără verificarea automată nu putem crea contul. Fotografia, e-mailul și notificările sunt la alegerea ta.</p>",
      true,
    ),
    s(
      "Cine le vede",
      ul(
        "<b>Oricine:</b> anunțurile, fotografiile și inițialele de la acte.",
        "<b>Cei doi participanți:</b> mesajele din conversația lor. Celălalt nu îți vede numele, e-mailul sau codul contului.",
        "<b>Cine începe o conversație:</b> întrebarea de verificare. Răspunsul corect nu îi este trimis.",
        "<b>Administratorul:</b> anunțurile, întrebările de verificare și numărul de raportări. Are acces tehnic și la mesaje, pe care le poate consulta pentru moderare sau securitate.",
        "<b>Unde este distribuit anunțul:</b> dacă cineva îl trimite pe Facebook, WhatsApp sau în altă parte, titlul, inițialele, textul și fotografia pot rămâne acolo și după ștergere.",
        "<b>Autoritățile:</b> doar când legea ne obligă.",
      ),
    ),
    s(
      "Ce păstrează browserul",
      "<p>Nu folosim cookie-uri. Folosim memoria locală a browserului pentru cont, ciorne și ce ai citit deja; este necesară ca site-ul să funcționeze. O ciornă poate conține fotografia și răspunsul de verificare până publici anunțul. „Ieși din cont” nu șterge ciornele, iar „Șterge toate datele mele” le șterge. Browserul instalează și un mic program pentru notificări, care nu păstrează date.</p><p>Pentru statistici despre vizite folosim Cloudflare Web Analytics, fără cookie-uri. Vedem doar adunat, nu pe persoane: pagina, sursa vizitei, țara, dispozitivul, browserul și viteza de încărcare. În funcție de setările Cloudflare, vizitele din unele țări pot să nu fie măsurate.</p>",
    ),
    s(
      "Furnizorii noștri",
      "<p>Unii furnizori sunt în afara Spațiului Economic European (SEE).</p>" +
        table(
          ["Furnizor", "Ce face", "Unde și cu ce garanție"],
          [
            ["Supabase", "Baza de date, conturile, funcția de notificări și jurnalele", `Datele stau la Paris (UE). Compania este în Singapore și poate avea acces din afara SEE, pe baza clauzelor contractuale standard ale Comisiei Europene. ${link("https://supabase.com/legal/dpa", "Acordul Supabase")}`],
            ["Cloudflare", "Găzduiește paginile, verifică prin Turnstile că nu ești robot la crearea contului și la cererea codului pe e-mail, redirecționează e-mailurile de contact", `SUA și alte țări: cadrul UE–SUA privind confidențialitatea datelor, cu clauze standard ca rezervă. ${link("https://www.cloudflare.com/cloudflare-customer-dpa/", "Acordul Cloudflare")}. Pentru îmbunătățirea Turnstile, Cloudflare este operator separat: ${link("https://www.cloudflare.com/turnstile-privacy-policy/", "detalii Turnstile")}`],
            ["Resend", "Trimite codurile de intrare, e-mailurile către administrator și răspunsurile de la contact", `SUA: cadrul UE–SUA și clauze standard. ${link("https://resend.com/legal/dpa", "Acordul Resend")}`],
            ["Google (Gmail)", "Căsuța în care ajung e-mailurile către administrator și mesajele de contact", `SUA și alte țări: cadrul UE–SUA și clauze standard. Este o căsuță Gmail obișnuită, pentru care se aplică politica Google. ${link("https://policies.google.com/privacy/frameworks?hl=ro", "Detalii Google")}`],
            ["Netlify", "Găzduiește adresa veche, regasit.netlify.app, până va trimite automat la regasit.ro. Cine o deschide ajunge la aceeași bază de date", `SUA: cadrul UE–SUA și clauze standard, după cum declară compania. ${link("https://www.netlify.com/privacy/", "Detalii Netlify")}`],
            ["Anthropic (Claude)", "Asistent AI folosit la întreținerea site-ului; poate vedea date în timpul unei verificări", `SUA și alte țări: decizii de adecvare și clauze standard, după cum declară compania. ${link("https://privacy.claude.com/en/articles/10458704-how-does-anthropic-protect-the-personal-data-of-claude-users", "Detalii Anthropic")}`],
          ],
        ) +
        `<p>Notificările trec criptate prin serviciul browserului tău: Google, Mozilla, Apple sau Microsoft. Conțin titlul anunțului și, la alerte, localitatea, niciodată textul mesajelor.</p><p>La fiecare anunț nou, modificat sau raportat și la potriviri, administratorul primește un e-mail cu tipul (pierdut sau găsit), categoria, județul, linkul anunțului și, la potriviri, scorul. E-mailul nu conține titlul, inițialele, descrierea, localitatea, fotografia, mesajele sau cine a raportat.</p><p>Poți cere o copie a garanțiilor la ${c}.</p>`,
      true,
    ),
    s(
      "Cât timp le păstrăm",
      table(
        ["Date", "Termen"],
        [
          ["Anunțul, fotografia, verificarea și conversațiile lui", "Până le ștergi, dar cel mult un an de la publicare. Ștergerea este automată, zilnic. Anunțul despre un act predat sau recuperat nu mai este public după 30 de zile."],
          ["Raportările", "Până la ștergerea anunțului, până îți ștergi datele sau până când administratorul verifică anunțul și îl afișează din nou."],
          ["Contul fără nume", "Până îl ștergi. Dacă are peste 30 de zile și nu mai are anunțuri, conversații, raportări sau alerte active, se șterge automat."],
          ["Contul cu e-mail", "Până îl ștergi sau ne ceri asta. Dacă nu este folosit 24 de luni și nu are anunțuri, conversații sau alerte active, se șterge automat."],
          ["IP-ul și browserul de lângă cont", "Până ieși din cont sau contul este șters."],
          ["Notificările și județele urmărite", "Până le oprești, îți ștergi datele sau browserul anulează abonarea. Serviciul browserului poate ține o notificare nelivrată cel mult 24 de ore."],
          ["Jurnalele tehnice Supabase", "O zi."],
          ["E-mailurile trimise prin Resend", "30 de zile."],
          ["E-mailurile către administrator, în Gmail", "Nu se șterg automat. Le ștergem noi, când nu mai sunt necesare sau când ne ceri. Cele trimise înainte de 26 decembrie 2026 conțin și textul anunțului."],
          ["Mesajele trimise la contact", "Cât e nevoie ca să răspundem, dar cel mult un an."],
        ],
      ) +
        "<p>„Șterge toate datele mele” șterge imediat datele din baza noastră. Copiile din e-mailuri rămân până la termenele de mai sus; dacă ne scrii, le ștergem mai repede pe cele din căsuța noastră.</p>",
      true,
    ),
    s(
      "Drepturile tale",
      ul(
        "Poți cere accesul la date, corectarea, ștergerea, restricționarea sau portabilitatea lor.",
        "Îți poți retrage oricând consimțământul pentru notificări, din pagina Potriviri sau din browser. Ce s-a trimis până atunci rămâne legal.",
        `Poți șterge singur, din ${link("#reguli", "Reguli")}, cu „Șterge toate datele mele”: anunțurile tale cu toate conversațiile lor, conversațiile începute de tine, raportările, contul și adresa de e-mail.`,
        `Dacă ai pierdut accesul la cont, scrie la ${c} și trimite linkul anunțului și un detaliu pe care îl știe doar autorul, de exemplu răspunsul de verificare.`,
        "Răspundem gratuit, în cel mult o lună. La cereri complicate termenul poate crește cu două luni; te anunțăm în prima lună și îți spunem de ce.",
        `Poți depune plângere la ANSPDCP: B-dul G-ral Gheorghe Magheru 28-30, sector 1, București, ${link("https://www.dataprotection.ro", "dataprotection.ro")}. Te poți adresa și instanței.`,
      ),
    ),
    s(
      "Dreptul de a te opune",
      `<p class="note"><b>Te poți opune oricând</b> folosirii datelor tale în temeiul interesului legitim, adică pentru inițialele de pe acte, moderare, securitate și statistici. Scrie la ${c} și spune-ne motivul legat de situația ta. Oprim folosirea datelor, în afară de cazul în care avem motive legitime mai puternice sau avem nevoie de ele într-un litigiu.</p>`,
    ),
    s(
      "Ce se întâmplă automat",
      "<p>Potrivirile sunt calculate cu reguli și punctaje și sunt doar sugestii. După trei raportări de la persoane diferite, anunțul este ascuns automat până îl verifică administratorul; dacă nu ești de acord, scrie-ne. Nu luăm decizii automate cu efecte juridice asupra ta.</p>",
    ),
    s("Vârsta", "<p>Dacă ai sub 16 ani, folosește site-ul împreună cu un părinte sau tutore.</p>"),
    s(
      "Ce te rugăm să nu publici",
      "<p>Nume complete, CNP, adrese, telefoane, e-mailuri, serii de acte sau fotografii cu persoane ori documente. Blocăm automat o parte dintre ele, dar filtrele pot greși.</p>",
    ),
    s("Schimbări", "<p>Dacă schimbăm această politică, actualizăm data de sus. Schimbările importante le anunțăm pe site.</p>"),
  ].join("")}</div>`;
};
export const renderPrivacy = () => ($("#app").innerHTML = policyHtml(OPERATOR, CONTACT));
