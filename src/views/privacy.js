import { CONTACT, OPERATOR } from "../backend.js";
import { $, escapeHtml } from "../utils.js";

// Se afișează public doar după completarea câmpurilor operator și contact din config.js.
export const HAS_POLICY = !!(OPERATOR && CONTACT);
export const policyHtml = (operator, contact) => {
  const o = escapeHtml(operator),
    c = escapeHtml(contact);
  const s = (t, body) => `<section><h3>${t}</h3>${body}</section>`,
    ul = (...x) => `<ul>${x.map((i) => `<li>${i}</li>`).join("")}</ul>`;
  return `<h2>Politica de confidențialitate</h2><p class="mut" style="margin-top:8px">Ultima actualizare: decembrie 2026</p><div class="rules">${[
    s("Cine răspunde de date", `<p>Operatorul este ${o}. Pentru orice întrebare sau cerere despre date, scrie la ${c}.</p>`),
    s(
      "Ce date folosim",
      ul(
        "<b>Anunțul:</b> categoria, titlul, descrierea, județul, localitatea, zona, data și fotografia, dacă adaugi una. Pentru anunțurile „Pe drum”, în loc de zonă: mijlocul de transport, plecarea, stațiile intermediare, destinația și, dacă le scrii, numărul cursei sau firma.",
        "<b>La acte:</b> doar tipul actului, inițialele titularului, județul, localitatea, zona, data, detaliile despre loc și unde se predă. Fotografiile sunt oprite.",
        "<b>Verificarea:</b> întrebarea și răspunsul corect scrise de găsitor.",
        "<b>Mesajele</b> și raportările trimise în aplicație.",
        "<b>Contul anonim:</b> un identificator creat automat când publici, scrii sau raportezi. Nu îți cerem nume sau telefon.",
        "<b>Adresa de e-mail</b>, doar dacă alegi să îți păstrezi contul ca să îl poți recupera. Nu apare pe site.",
        "<b>Notificările</b>, doar dacă le pornești: adresa de notificare și cheile create de browserul tău, plus județele pentru care ai cerut alerte.",
        "<b>E-mailurile pe care ni le trimiți:</b> adresa ta și ce scrii în mesaj.",
        "<b>Statistici despre vizite:</b> pagina văzută, de unde ai ajuns, țara, tipul de dispozitiv și de browser și viteza de încărcare. Le vedem doar adunate, nu pe persoane.",
        "<b>Date tehnice:</b> adresa IP și informații despre browser, prelucrate de furnizorii noștri pentru funcționare și securitate.",
      ),
    ),
    s(
      "De ce și în ce temei",
      ul(
        "Ca să publicăm anunțul, să ai contul cu e-mail dacă îl ceri, să căutăm potriviri și să transmitem mesajele: furnizarea serviciului cerut de tine (art. 6 alin. 1 lit. b GDPR).",
        "Ca să vedem cât și cum este folosit site-ul și să îl îmbunătățim: interesul legitim (art. 6 alin. 1 lit. f GDPR).",
        "Ca să prevenim abuzurile, să moderăm și să protejăm site-ul: interesul legitim (art. 6 alin. 1 lit. f GDPR).",
        "Ca inițialele de pe un act găsit să ajute titularul să îl recupereze: interesul legitim al titularului (art. 6 alin. 1 lit. f GDPR).",
      ) + "<p>Potrivirile sunt calculate automat și sunt doar sugestii. Nu luăm decizii cu efecte juridice asupra ta.</p>",
    ),
    s(
      "Cine le vede",
      ul(
        "Anunțurile și fotografiile sunt publice.",
        "Mesajele le văd cei doi participanți. Administratorul are acces tehnic la ele și le poate consulta pentru moderare sau securitate.",
        "Întrebarea de verificare o vede doar cine începe o conversație, iar răspunsul corect nu îi este trimis.",
        "Supabase găzduiește baza de date, în Uniunea Europeană (Paris). Cloudflare găzduiește paginile site-ului și verifică, prin Turnstile, că nu ești un program automat atunci când se creează contul anonim; pentru asta prelucrează adresa IP și date tehnice despre browser. Dacă cineva distribuie un anunț pe Facebook, WhatsApp sau în altă parte, titlul, textul și fotografia lui publică pot rămâne copiate acolo și după ștergere. Dacă pornești notificările, ele trec criptate prin serviciul browserului tău (Google, Mozilla, Apple sau Microsoft). La fiecare anunț nou, modificat sau raportat și la fiecare potrivire, administratorul primește un e-mail cu textul anunțurilor, trimis prin Resend (SUA) și primit în Gmail (Google). Dacă faci cont cu e-mail, codurile de intrare îți sunt trimise tot prin Resend.",
        "Mesajele trimise pe adresa de contact trec prin Cloudflare și ajung în Gmail (Google). Răspunsurile de pe această adresă pleacă prin Resend.",
        "Adresa veche a site-ului, regasit.netlify.app, rămâne găzduită de Netlify (SUA) până când va trimite automat la regasit.ro. Cine o deschide ajunge la aceeași bază de date.",
        "Autoritățile, doar când legea ne obligă.",
      ) +
        "<p>Nu vindem datele. Furnizorii pot prelucra unele date și în afara Spațiului Economic European, cu garanțiile cerute de GDPR.</p>",
    ),
    s(
      "Cât timp le păstrăm",
      ul(
        "Anunțul și conversațiile lui: până le ștergi, dar cel mult un an. Cele mai vechi sunt șterse automat, printr-o curățare zilnică.",
        "Raportările: până la ștergerea anunțului sau a datelor tale.",
        "Datele pentru notificări și județele urmărite: până le oprești, apeși „Șterge toate datele mele” sau browserul le anulează.",
        "Adresa de e-mail: până apeși „Șterge toate datele mele” sau ne ceri ștergerea ei.",
        "Identificatorul anonim: până apeși „Șterge toate datele mele” sau ne ceri ștergerea lui. Dacă are peste 30 de zile și nu mai are anunțuri, conversații, raportări sau alerte active, se șterge automat.",
        "E-mailurile trimise nouă: cât e nevoie ca să răspundem, dar cel mult un an.",
        "Copiile de siguranță și jurnalele tehnice: după termenele furnizorilor.",
      ),
    ),
    s(
      "Ce păstrează browserul",
      "<p>Folosim doar memoria locală a browserului, pentru cont, ciorne și ce ai citit deja. Este necesară pentru funcționare. Nu folosim reclame. Pentru statistici despre vizite folosim Cloudflare Web Analytics, fără cookie-uri.</p>",
    ),
    s(
      "Drepturile tale",
      ul(
        "Poți cere accesul la date, corectarea, ștergerea, restricționarea sau portabilitatea lor și te poți opune prelucrării.",
        `Îți poți șterge anunțurile, conversațiile începute de tine, raportările, identificatorul anonim și adresa de e-mail din <a href="#reguli">Reguli</a>, cu „Șterge toate datele mele”.`,
        "Dacă un anunț conține date despre tine, îl poți raporta sau ne poți scrie, chiar dacă nu l-ai publicat tu.",
        "Răspundem în cel mult o lună. Fiindcă nu îți știm numele, îți putem cere detalii ca să găsim anunțul.",
        `Poți depune plângere la ANSPDCP, <a href="https://www.dataprotection.ro">dataprotection.ro</a>.`,
      ),
    ),
    s(
      "Ce te rugăm să nu publici",
      "<p>Nume complete, CNP, adrese, telefoane, e-mailuri, serii de acte sau fotografii cu persoane ori documente. Blocăm automat o parte dintre ele, dar filtrele pot greși.</p>",
    ),
  ].join("")}</div>`;
};
export const renderPrivacy = () => ($("#app").innerHTML = policyHtml(OPERATOR, CONTACT));
