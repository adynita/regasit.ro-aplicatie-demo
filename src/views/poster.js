import qrcode from "qrcode-generator";
import { picture } from "../art.js";
import { LIVE } from "../backend.js";
import { adLink } from "../share.js";
import { app, findAd } from "../state.js";
import { $, escapeHtml } from "../utils.js";
import { handoverStatus, name, where } from "./shared.js";

// Ce îi cere afișul celui care îl citește. La acte nu există mesaje, deci textul e altul.
const ask = (a) =>
  a.cat === "acte"
    ? a.t === "l"
      ? "Ai găsit acest act? Predă-l la poliție sau la evidența persoanelor, apoi anunță-l pe regasit.ro."
      : "Dacă e al tău, întreabă unde a fost predat. Găsitorul nu îl dă personal."
    : a.t === "l"
      ? "Ai informații? Scanează codul și scrie-ne pe regasit.ro."
      : "E al tău? Scanează codul și scrie găsitorului pe regasit.ro.";
const qr = (text) => {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  return q.createSvgTag({ scalable: true, margin: 0, alt: "Cod QR cu linkul anunțului" });
};
// Afiș de o pagină A4 pentru un anunț, la adresa #afis-<id>.
export function renderPoster(id) {
  const a = findAd(id);
  if (!a) {
    $("#app").innerHTML = `<p class="mut">${LIVE && !app.loaded ? "Se încarcă anunțul…" : "Anunțul nu mai există."}</p>`;
    return;
  }
  const link = adLink(a.id);
  $("#app").innerHTML =
    `<div class="act noprint"><button class="b k" data-a="print">Printează afișul</button><a class="b" href="#anunt-${escapeHtml(a.id)}">Înapoi la anunț</a></div>
<article class="poster"><p class="ph ph-${a.t}">${a.t === "l" ? "Pierdut" : "Găsit"}</p>${a.demo ? "<p><b>EXEMPLU – anunț de probă, nu este real.</b></p>" : ""}<h2>${name(a)}</h2>${picture(a)}<p class="loc">${where(a)}</p>${a.desc ? `<p>${escapeHtml(a.desc)}</p>` : ""}${handoverStatus(a) ? `<p><b>${handoverStatus(a)}</b></p>` : ""}<div class="scan">${qr(link)}<div><p><b>${ask(a)}</b></p><p class="url">${escapeHtml(link)}</p><p class="small">Nu trimite bani înainte să vezi obiectul.</p></div></div></article>`;
}
