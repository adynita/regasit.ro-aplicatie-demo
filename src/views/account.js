import { confirmCode, myEmail, requestCode } from "../backend.js";
import { app, isMine } from "../state.js";
import { $, escapeHtml, toast } from "../utils.js";

// Ecranul #cont. „pending” ține minte adresa la care s-a trimis codul.
let pending;
export async function renderAccount() {
  const email = await myEmail();
  if (location.hash !== "#cont") return;
  const show = (h) => ($("#app").innerHTML = `<h2>Contul meu</h2><div class="rules"><section>${h}</section></div>`);
  if (email)
    return show(
      `<p>Ești în contul <b>${escapeHtml(email)}</b>.</p><p class="mut">Pe alt telefon sau calculator, deschide „Cont” și scrie aceeași adresă ca să îți vezi anunțurile.</p><button class="b" data-a="signout">Ieși din cont pe acest dispozitiv</button>`,
    );
  if (pending)
    return show(
      `<p>Am trimis un cod la <b>${escapeHtml(pending.email)}</b>. Verifică și în Spam.</p><form id="acc-code"><label for="acc-token">Codul din e-mail</label><input id="acc-token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" required /><button class="b k">Confirmă</button></form><button class="lnk" data-a="otheremail">Folosește altă adresă</button>`,
    );
  const own = app.data.ads.some(isMine);
  show(
    `<p>Nu ai nevoie de cont ca să publici. Cu o adresă de e-mail îți poți recupera anunțurile pe alt dispozitiv sau după ștergerea datelor din browser.</p><form id="acc-email"><label for="acc-address">Adresa ta de e-mail</label><input id="acc-address" type="email" autocomplete="email" required /><button class="b k">Trimite-mi codul</button></form><p class="mut">Folosim adresa doar pentru cont; nu apare pe site. Un cont nefolosit 24 de luni se șterge automat.${own ? " Dacă ai deja un cont pe această adresă și intri în el, anunțurile publicate acum de pe acest dispozitiv fără cont nu vor mai apărea ca ale tale." : ""} <a href="#confidentialitate">Politica de confidențialitate</a></p>`,
  );
}
export function otherEmail() {
  pending = null;
  renderAccount();
}
export async function submitAccount(form) {
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    if (form.id === "acc-email") {
      const email = $("#acc-address").value.trim().toLowerCase();
      pending = { email, type: await requestCode(email) };
      renderAccount();
    } else {
      await confirmCode(pending.email, $("#acc-token").value.trim(), pending.type);
      pending = null;
      // Reîncărcăm: anunțurile, mesajele și alertele sunt ale contului nou.
      location.reload();
    }
  } catch (e) {
    button.disabled = false;
    toast(e.message);
  }
}
