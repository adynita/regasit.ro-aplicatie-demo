import { areaBox } from "../areas.js";
import { picture } from "../art.js";
import { LIVE } from "../backend.js";
import { pushBox } from "../push.js";
import { app, isMine, matches, myMatches, save } from "../state.js";
import { $, escapeHtml } from "../utils.js";
import { name, tag, where } from "./shared.js";

export const half = (a) =>
  `<button data-a="open" data-id="${a.id}">${picture(a)}<span>${tag(a)}<h3>${name(a)}</h3><span class="mut">${where(a)}${isMine(a) ? "<br><b>Anunțul tău</b>" : ""}</span></span></button>`;
export const pair = (m) => {
  const o = isMine(m.l) ? m.f : m.l,
    me = isMine(m.l) || isMine(m.f);
  return `<article class="pair"><div class="s">${half(m.l)}${half(m.f)}</div><div class="why"><p class="pct">Potrivire posibilă – ${m.s}% compatibilitate</p><p>${escapeHtml(m.why.join(" · "))}</p><p class="mut note-s">Scor orientativ: nu este o probabilitate și nu confirmă că e același obiect.</p>${me ? (m.l.cat === "acte" ? `<button class="b k" data-a="open" data-id="${m.f.id}">${isMine(m.l) ? "Vezi de unde îl iei" : "Vezi unde se predă"}</button>` : `<button class="b k" data-a="chat" data-id="${o.id}">${o.t === "f" ? "Scrie găsitorului" : "Scrie proprietarului"}</button>`) : ""}</div></article>`;
};
export function renderMatches() {
  const my = myMatches(),
    ot = LIVE ? [] : matches().filter((m) => !isMine(m.l) && !isMine(m.f));
  app.data.seen = [...new Set([...app.data.seen, ...my.map((m) => m.id)])];
  save();
  $("#app").innerHTML =
    `<h2>Potriviri pentru tine</h2><p class="mut" style="margin-top:8px">O potrivire cere aceeași categorie, același județ sau unul apropiat și cuvinte comune. Cu cât locurile sunt mai apropiate, cu atât scorul e mai mare. Anunțurile „Pe drum” se compară și cu localitățile de pe traseu.</p>${pushBox()}${areaBox()}` +
    (my.length
      ? my.map(pair).join("")
      : '<div class="empty" style="margin-top:18px"><h3>Nicio potrivire încă</h3><p>Apar aici când cineva publică un anunț asemănător cu al tău.</p></div>') +
    (ot.length
      ? `<h2 style="margin-top:44px">Alte potriviri din aplicație</h2><p class="mut" style="margin-top:8px">În aplicația reală le-ar vedea doar cei doi autori. Aici sunt afișate ca exemplu.</p>${ot.map(pair).join("")}`
      : "");
}
