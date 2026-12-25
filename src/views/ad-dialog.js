import { picture } from "../art.js";
import { CATEGORIES } from "../constants.js";
import { findAd, isMine } from "../state.js";
import { $, escapeHtml } from "../utils.js";
import { handoverStatus, name, tag, where } from "./shared.js";

const NO_CHAT = "La acte nu există mesaje, ca nimeni să nu poată cere bani sau date personale.";

export function openAd(id) {
  const a = findAd(id);
  if (!a) return;
  const A = a.cat === "acte",
    f = a.t === "f";
  let info = "",
    act = "";
  if (A && f)
    info = `<p class="note"><b>${handoverStatus(a)}.</b> ${isMine(a) ? (a.done ? "Mulțumim! Titularul știe unde să întrebe. Anunțul rămâne public 30 de zile de la predare." : "Du-l în 24 de ore. Nu îl da direct cuiva care te contactează.") : "Dacă e al tău, întreabă acolo și ia un alt document cu fotografie. Găsitorul nu îl dă personal. " + NO_CHAT}</p>`;
  else if (A)
    info = isMine(a)
      ? `<p class="note">Dacă cineva îl găsește și publică un anunț, vezi la <a href="#potriviri">Potriviri</a> unde a fost predat. ${NO_CHAT}</p>`
      : `<p class="note">Dacă ai găsit acest act, nu îl trimite titularului. Predă-l la poliție sau la evidența persoanelor și apasă „Am găsit acest act”, ca titularul să vadă unde este. ${NO_CHAT}</p>`;
  else if (f && !isMine(a))
    info = `<p class="note">Găsitorul îți va pune o întrebare despre un detaliu care nu apare în anunț.</p>`;
  if (isMine(a))
    act = a.closed
      ? ""
      : (A && f && !a.done
          ? `<button class="b k" data-a="handed" data-id="${id}">Am predat actul</button>`
          : "") +
        `<button class="b" data-a="edit" data-id="${id}">Editează</button>` +
        `<button class="b" data-a="close" data-id="${id}">${f ? "A ajuns la proprietar" : "L-am recuperat"}</button><button class="lnk" data-a="del" data-id="${id}">Șterge</button>`;
  else
    act =
      (A
        ? f
          ? ""
          : `<button class="b k" data-a="fact" data-id="${id}">Am găsit acest act</button>`
        : `<button class="b k" data-a="chat" data-id="${id}">${f ? "Cred că e al meu" : "Cred că l-am găsit"}</button>`) +
      `<button class="lnk" data-a="rep">${a.rep ? "Raportat" : "Raportează"}</button>`;
  $("#dlg").innerHTML =
    `<div class="dt">${picture(a)}<div>${tag(a)}<h2>${name(a)}</h2><p class="mut">${where(a)}<br>${CATEGORIES[a.cat]} · ${isMine(a) ? "Publicat de tine" : "Publicat de " + escapeHtml(a.by)}</p>${a.desc ? `<p>${escapeHtml(a.desc)}</p>` : ""}${info}<div class="act">${act}${a.closed ? "" : `<button class="b" data-a="share" data-id="${id}">Distribuie</button><button class="b" data-a="poster" data-id="${id}">Afiș</button>`}</div><div id="share" class="act"></div><div><button class="b" data-a="x">Închide</button></div></div></div>`;
  $("#dlg").dataset.id = id;
  if (!$("#dlg").open) $("#dlg").showModal();
}
