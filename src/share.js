import { LIVE } from "./backend.js";
import { points } from "./localities.js";
import { findAd } from "./state.js";
import { $, escapeHtml, toast } from "./utils.js";

// Adresa directă a unui anunț și textul care o însoțește. /a/<id> (functions/a) dă și previzualizarea pentru rețele sociale.
export const adLink = (id) => (LIVE ? `${location.origin}/a/${id}` : `${location.origin}${location.pathname}#anunt-${id}`);
export const shareText = (a) =>
  `${a.demo ? "EXEMPLU – " : ""}${a.t === "l" ? "Pierdut" : "Găsit"}: ${a.title}${a.ini ? ", " + a.ini : ""} (${points(a)
    .map((p) => p.city)
    .join(" → ")}) pe regasit.ro`;

// Variantele de distribuire, sub butonul din fereastra anunțului. Nimic nu pleacă până nu alege utilizatorul.
export function showShare(id) {
  const a = findAd(id),
    link = adLink(id),
    text = shareText(a);
  const out = (href, label) => `<a class="b" href="${escapeHtml(href)}" target="_blank" rel="noopener">${label}</a>`;
  $("#share").innerHTML =
    out("https://wa.me/?text=" + encodeURIComponent(text + "\n" + link), "WhatsApp") +
    out("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(link), "Facebook") +
    `<button class="b" data-a="copylink" data-id="${id}">Copiază linkul</button>` +
    (navigator.share ? `<button class="b" data-a="shareother" data-id="${id}">Alte aplicații</button>` : "") +
    `<input class="link" readonly aria-label="Linkul anunțului" value="${escapeHtml(link)}">`;
}
export const copyLink = (id) =>
  Promise.resolve()
    .then(() => navigator.clipboard.writeText(adLink(id)))
    .then(() => toast("Link copiat."))
    .catch(() => {
      $("#share input").select();
      toast("Nu am putut copia. Linkul e selectat: copiază-l de mână.");
    });
export const shareOther = (id) =>
  navigator.share({ title: "regasit.ro", text: shareText(findAd(id)), url: adLink(id) }).catch(() => {});
