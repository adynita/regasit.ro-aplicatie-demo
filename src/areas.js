import { LIVE, myAreas, setArea } from "./backend.js";
import { COUNTIES } from "./constants.js";
import { enablePush, pushState } from "./push.js";
import { escapeHtml } from "./utils.js";

// Alertele pe județ: o notificare la fiecare anunț nou de acolo. Funcționează doar cu notificările pornite.
export let areas = [];
export const loadAreas = async () => {
  areas = (await myAreas()) || [];
};
export async function toggleArea(county) {
  const wanted = !(areas.includes(county) && pushState === "on");
  if (wanted && pushState !== "on") {
    if (!pushState || pushState === "ios")
      throw new Error(
        pushState
          ? "Pe iPhone, adaugă întâi site-ul pe ecranul principal. Pașii sunt la Potriviri."
          : "Browserul acesta nu poate primi notificări. Încearcă din altul.",
      );
    await enablePush();
  }
  await setArea(county, wanted);
  await loadAreas();
  return wanted;
}
const label = (c) => (c === "B" ? "București" : "jud. " + (COUNTIES[c]?.[0] || c));
export const areaButton = (c) => {
  if (!LIVE || !c) return "";
  const on = areas.includes(c) && pushState === "on";
  return `<button class="b" data-a="area" data-id="${escapeHtml(c)}">${on ? "Oprește alertele pentru" : "Anunță-mă de anunțuri noi din"} ${label(c)}</button>`;
};
export const areaBox = () =>
  !LIVE
    ? ""
    : areas.length && pushState === "on"
      ? `<div class="note push"><p><b>Alerte pe zonă.</b> Primești o notificare la fiecare anunț nou din aceste județe.</p>${areas.map(areaButton).join("")}</div>`
      : '<p class="mut">Poți urmări și un județ întreg: alege-l la <a href="#anunturi">Anunțuri</a> și apasă „Anunță-mă de anunțuri noi”.</p>';
