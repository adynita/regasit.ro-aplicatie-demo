import { areaBox } from "../areas.js";
import { LIVE, confirmCode, myEmail, requestCode } from "../backend.js";
import { movePush, pushBox } from "../push.js";
import { app, isMine } from "../state.js";
import { $, escapeHtml, toast } from "../utils.js";
import { card } from "./shared.js";

// Ecranul #cont: anunțurile proprii, alertele și, dacă e pornit, contul cu e-mail.
// „pending” ține minte adresa la care s-a trimis codul.
let pending;
// Se reface și la fiecare noutate de pe server, fără să atingă formularul de e-mail.
export function renderMine() {
  if (!$("#my-ads")) return;
  const own = app.data.ads.filter(isMine).sort((a, b) => b.date.localeCompare(a.date));
  $("#my-ads").innerHTML =
    `<h3>Anunțurile mele${own.length ? ` (${own.length})` : ""}</h3>` +
    (own.length
      ? `<div class="grid">${own.map(card).join("")}</div>`
      : LIVE && !app.loaded
        ? "<p>Se încarcă anunțurile…</p>"
        : '<div class="empty"><p>Nu ai niciun anunț publicat de pe acest dispozitiv.</p><a class="b k" href="#publica">Publică un anunț</a></div>');
  if ($("#own-warn")) $("#own-warn").hidden = !own.length;
  $("#my-alerts").innerHTML = `<h3>Notificări și județe urmărite</h3>${pushBox()}${areaBox() || '<p class="mut">Notificările funcționează doar pe site-ul publicat.</p>'}`;
}
export function renderAccount() {
  $("#app").innerHTML =
    `<h2>Contul meu</h2>${app.admin ? '<p style="margin-top:12px"><a class="b" href="#admin">Administrare</a></p>' : ""}<div class="rules"><section class="wide" id="my-ads"></section><section id="my-alerts"></section>${app.emailLogin ? '<section id="my-email"></section>' : ""}<section><h3>Datele mele</h3><p>Le poți șterge pe toate din <a href="#reguli">Reguli</a>, cu „Șterge toate datele mele”.</p></section></div>`;
  renderMine();
  return renderEmail();
}
async function renderEmail() {
  if (!$("#my-email")) return;
  const email = await myEmail();
  if (!$("#my-email")) return;
  const show = (h) => ($("#my-email").innerHTML = `<h3>Contul cu e-mail</h3>${h}`);
  if (email)
    return show(
      `<p>Ești în contul <b>${escapeHtml(email)}</b>.</p><p class="mut">Pe alt telefon sau calculator, deschide „Contul meu” și scrie aceeași adresă ca să îți vezi anunțurile.</p><button class="b" data-a="signout">Ieși din cont pe acest dispozitiv</button>`,
    );
  if (pending)
    return show(
      `<p>Am trimis un cod la <b>${escapeHtml(pending.email)}</b>. Verifică și în Spam.</p><form id="acc-code"><label for="acc-token">Codul din e-mail</label><input id="acc-token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" required /><button class="b k">Confirmă</button></form><button class="lnk" data-a="otheremail">Folosește altă adresă</button>`,
    );
  show(
    `<p>Nu ai nevoie de cont ca să publici. Cu o adresă de e-mail îți poți recupera anunțurile pe alt dispozitiv sau după ștergerea datelor din browser.</p><form id="acc-email"><label for="acc-address">Adresa ta de e-mail</label><input id="acc-address" type="email" autocomplete="email" required /><button class="b k">Trimite-mi codul</button></form><p class="mut">Folosim adresa doar pentru cont; nu apare pe site. Un cont nefolosit 24 de luni se șterge automat.<span id="own-warn"${app.data.ads.some(isMine) ? "" : " hidden"}> Dacă ai deja un cont pe această adresă și intri în el, anunțurile publicate acum de pe acest dispozitiv fără cont nu vor mai apărea ca ale tale.</span> <a href="#confidentialitate">Politica de confidențialitate</a></p>`,
  );
}
export function otherEmail() {
  pending = null;
  renderEmail();
}
export async function submitAccount(form) {
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    if (form.id === "acc-email") {
      const email = $("#acc-address").value.trim().toLowerCase();
      pending = { email, type: await requestCode(email) };
      renderEmail();
    } else {
      await confirmCode(pending.email, $("#acc-token").value.trim(), pending.type);
      pending = null;
      await movePush();
      // Reîncărcăm: anunțurile, mesajele și alertele sunt ale contului nou.
      location.reload();
    }
  } catch (e) {
    button.disabled = false;
    toast(e.message);
  }
}
