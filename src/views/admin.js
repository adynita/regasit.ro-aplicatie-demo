import { picture } from "../art.js";
import { LIVE, adminAds, adminCode, isAdmin } from "../backend.js";
import { CATEGORIES } from "../constants.js";
import { pushBox } from "../push.js";
import { $, countLabel, escapeHtml } from "../utils.js";
import { handoverStatus, name, tag, where } from "./shared.js";

// Ecran pentru administrator (#admin). Serverul verifică accesul la fiecare cerere.
const row = (a) =>
  `<article class="adm${a.hidden ? " off" : ""}">${picture(a)}<div><div>${tag(a)} <span class="mut">${CATEGORIES[a.cat]} · publicat ${new Date(a.created).toLocaleString("ro-RO", { dateStyle: "medium", timeStyle: "short" })}</span></div><h3>${name(a)}</h3><p class="mut">${where(a)}</p>${a.desc ? `<p>${escapeHtml(a.desc)}</p>` : ""}${a.q ? `<p class="mut">Întrebare: ${escapeHtml(a.q)}</p>` : ""}${handoverStatus(a) ? `<p class="mut">${handoverStatus(a)}</p>` : ""}${a.reports ? `<p class="bad">${countLabel(a.reports, "raportare", "raportări")}</p>` : ""}${a.hidden ? '<p class="bad">Ascuns: nu apare pe site.</p>' : ""}<div class="act"><button class="b" data-a="admin" data-do="${a.hidden ? "show" : "hide"}" data-id="${a.id}">${a.hidden ? "Afișează din nou" : "Ascunde"}</button><button class="lnk" data-a="admin" data-do="delete" data-id="${a.id}">Șterge definitiv</button></div></div></article>`;
export async function renderAdmin() {
  const show = (h) => location.hash === "#admin" && ($("#app").innerHTML = `<h2>Administrare</h2>${h}`);
  if (!LIVE) return show("<p>Disponibilă doar pe site-ul real.</p>");
  show('<p class="mut">Se încarcă…</p>');
  try {
    if (!(await isAdmin()))
      return show(
        '<p>Acest browser nu are acces de administrator.</p><button class="b k" data-a="admincode">Arată codul acestui browser</button><p id="code"></p>',
      );
    const ads = await adminAds(),
      hidden = ads.filter((a) => a.hidden).length;
    show(
      `${pushBox()}<p><b>${countLabel(ads.length, "anunț", "anunțuri")}</b>${hidden ? `, din care ${hidden} ascunse` : ""}. Cele mai noi apar primele.</p>${ads.map(row).join("")}`,
    );
  } catch (e) {
    show(`<p class="bad">${escapeHtml(e.message)}</p>`);
  }
}
export async function showAdminCode() {
  $("#code").innerHTML = `Cod: <b>${escapeHtml(await adminCode())}</b>`;
}
