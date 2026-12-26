import { LIVE } from "../backend.js";
import { areaButton } from "../areas.js";
import { CATEGORIES, COUNTIES, ROMANIA_PATH, SECTORS, VIA } from "../constants.js";
import { points, loadLocalities, loadNearby, placeKey } from "../localities.js";
import { app, isMine, myMatches } from "../state.js";
import { $, countLabel, escapeHtml, fold } from "../utils.js";
import { card, counties, countyName, name, options } from "./shared.js";

// Localitățile din jurul celei alese: { id, places } sau { id, error }.
let nearby = null;
const nearbyId = () => [app.filters.county, app.filters.city, app.filters.km].join("|");
export async function updateNearby() {
  const f = app.filters,
    id = nearbyId();
  if (!f.km || nearby?.id === id) return;
  nearby = { id };
  const places = await loadNearby(f.county, f.city, +f.km).catch(() => null);
  if (nearbyId() !== id) return;
  nearby = { id: places ? id : "", places, error: !places };
  if ($("#res")) renderResults();
}
// Anunțurile „Pe drum” apar la capete și la stațiile intermediare.
const inPlace = (ad) => points(ad).some(atPlace);
const atPlace = (a) => {
  const f = app.filters;
  if (f.km && nearby?.id === nearbyId() && nearby.places?.has(placeKey(a.county, a.city))) return true;
  return (!f.county || a.county === f.county) && (!f.city || a.city === f.city);
};
export const filteredAds = () =>
  app.data.ads
    .filter(
      (a) =>
        (!app.filters.t || (app.filters.t === "m" ? isMine(a) : a.t === app.filters.t)) &&
        (!app.filters.cat || a.cat === app.filters.cat) &&
        inPlace(a) &&
        (!app.filters.from || a.date >= app.filters.from) &&
        (!app.filters.to || a.date <= app.filters.to) &&
        fold(app.filters.q)
          .split(/\s+/)
          .every((w) => fold([a.title, a.desc, a.area, VIA[a.via], ...points(a).flatMap((x) => [x.city, countyName(x)])].join(" ")).includes(w)),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
// „2 anunțuri · 7 exemple”: exemplele nu se numără niciodată la anunțurile reale.
export const adCount = (ads) => {
  const ex = ads.filter((a) => a.demo).length,
    real = ads.length - ex;
  return [real || !ex ? countLabel(real, "anunț", "anunțuri") : "", ex ? countLabel(ex, "exemplu", "exemple") : ""].filter(Boolean).join(" · ");
};
export function romaniaMap() {
  const n = (c) => app.data.ads.filter((a) => !a.closed && points(a).some((x) => x.county === c));
  // Județele cu anunțuri se desenează ultimele, ca să fie deasupra punctelor goale.
  const list = Object.entries(COUNTIES)
    .map(([c, v]) => [c, v, n(c)])
    .sort((a, b) => a[2].length - b[2].length);
  let onlyExamples = false;
  const dots = list
    .map(([c, [t, x, y], here]) => {
      const on = app.filters.county === c,
        k = here.length,
        ex = k > 0 && here.every((a) => a.demo),
        label = `${t}: ${adCount(here)}`;
      onlyExamples ||= ex;
      return `<g role="button" tabindex="0" data-a="county" data-id="${c}" class="${on ? "on" : ""}${k ? "" : " zero"}${ex ? " ex" : ""}" aria-pressed="${on}" aria-label="${label}"><title>${label}</title><circle class="hit" cx="${x}" cy="${y}" r="16"/><circle cx="${x}" cy="${y}" r="${k ? 16 : 5}"/>${k ? `<text class="c" x="${x}" y="${y + 6}">${k}</text>` : ""}${k || on ? `<text class="l" x="${x}" y="${y - 21}" text-anchor="middle">${t}</text>` : ""}</g>`;
    })
    .join("");
  return `<div id="map-box"><svg id="map" viewBox="-2 0 644 460" role="group" aria-label="Harta României cu numărul de anunțuri pe județ"><path d="${ROMANIA_PATH}"/>${dots}</svg>${onlyExamples ? '<p class="leg"><i></i>doar exemple</p>' : ""}</div>`;
}
export function renderResults() {
  const r = filteredAds(),
    real = r.filter((a) => !a.demo),
    examples = r.filter((a) => a.demo),
    f = app.filters,
    on = [f.t, f.cat, f.from, f.to].filter(Boolean).length;
  $("#more").textContent = on ? `Filtre (${on})` : "Filtre";
  $("#res").innerHTML =
    `<div class="rowx"><b aria-live="polite">${adCount(r)}</b>${Object.values(app.filters).some(Boolean) ? '<button class="lnk" data-a="clear">Șterge filtrele</button>' : ""}</div>${app.filters.km && nearby?.error ? '<p class="bad" role="alert">Nu am putut încărca localitățile din jur. Reîncarcă pagina și încearcă din nou.</p>' : ""}` +
    (r.length
      ? (real.length ? `<div class="grid">${real.map(card).join("")}</div>` : "") +
        (examples.length
          ? `<section class="examples" aria-labelledby="ex-t"><h3 id="ex-t">Exemple</h3><p>Anunțuri de probă, ca să vezi cum arată site-ul. Nu sunt obiecte reale.</p><div class="grid">${examples.map(card).join("")}</div></section>`
          : "")
      : `<div class="empty"><h3>Niciun anunț pentru filtrele alese</h3><p>Publică un anunț și te anunțăm când apare ceva asemănător.</p><a class="b k" href="#pierdut">Publică „Am pierdut”</a></div>`);
}
const startButtons = `<div class="two"><button class="big" data-a="go" data-id="pierdut">Am pierdut<small>Caută și publică un anunț</small></button><button class="big f" data-a="go" data-id="gasit">Am găsit<small>Ajută proprietarul să afle</small></button></div>`;
export const renderPublish = () =>
  ($("#app").innerHTML =
    `<h2>Publică un anunț</h2><p class="mut" style="margin:8px 0 18px">E gratuit și nu trebuie să îți faci cont. Alege ce s-a întâmplat:</p>${startButtons}`);
// Starea implicită: deschis pe calculator, strâns pe telefon și, după primul anunț propriu, strâns peste tot.
// Titlul rămâne mereu pe pagină; alegerea vizitatorului se păstrează cât e deschis site-ul.
let stepsOpen;
export const toggleSteps = () => (stepsOpen = !$(".how").open);
const steps = () =>
  `<details class="how"${(stepsOpen ?? (matchMedia("(min-width: 641px)").matches && !app.data.ads.some(isMine))) ? " open" : ""}><summary data-a="steps">Cum funcționează</summary><ol><li><b>Publici</b> Spui ce ai pierdut sau ce ai găsit. Nu îți cerem numărul de telefon.</li><li><b>Comparăm</b> Căutăm anunțuri asemănătoare din județ și din cele vecine.</li><li><b>Verificați</b> Găsitorul îți va pune o întrebare despre un detaliu care nu apare în anunț. Dacă ai găsit o carte de identitate, predă-o la poliție sau la evidența persoanelor.</li></ol></details>`;
// Doar în modul demo (local și preview): aici și anunțurile fără „Exemplu” sunt inventate.
const demoNotice =
  '<p class="note" id="demo-note" style="margin-top:16px"><b>Versiune de probă: toate anunțurile de mai jos sunt fictive</b>, inclusiv cele fără eticheta „Exemplu”. Nu sunt obiecte reale, iar ce publici aici rămâne doar în browserul tău.</p>';
let filtersOpen = false;
export function toggleFilters() {
  filtersOpen = !filtersOpen;
  $(".fil").classList.toggle("open", filtersOpen);
  $("#more").setAttribute("aria-expanded", filtersOpen);
}
export function renderAds() {
  const m = myMatches().filter((m) => !app.data.seen.includes(m.id));
  $("#hero").innerHTML =
    `<div class="hero"><div><h1>Spune ce ai pierdut sau ce ai găsit</h1><p>Comparăm anunțurile între ele și te anunțăm când două se potrivesc.</p>${startButtons}</div>${romaniaMap()}</div>`;
  $("#app").innerHTML =
    (m.length
      ? `<div class="alert"><p><b>${m.length === 1 ? "O potrivire nouă" : m.length + " potriviri noi"} pentru anunțurile tale.</b> ${m.map((x) => name(isMine(x.l) ? x.l : x.f)).join("; ")}</p><a class="b" href="#potriviri">Vezi potrivirile</a></div>`
      : "") +
    steps() +
    `<h2>Anunțuri recente</h2><div class="fil${filtersOpen ? " open" : ""}"><label>Caută<input id="f-q" data-f="q" type="search" placeholder="ex. căști negre sau un sat" value="${escapeHtml(app.filters.q)}"></label><label>Județ<select id="f-county" data-f="county">${options([["", "Toată țara"], ...counties], app.filters.county)}</select></label><button id="more" class="b" data-a="filters" aria-expanded="${filtersOpen}" aria-controls="ch">Filtre</button><label class="late">De la data<input id="f-from" data-f="from" type="date" value="${app.filters.from}"></label><label class="late">Până la data<input id="f-to" data-f="to" type="date" value="${app.filters.to}"></label></div><div class="chips" id="pl"></div><div class="chips" id="ch"></div>${LIVE ? "" : demoNotice}<div id="res"></div>`;
  renderChips();
  renderResults();
}
const around = (only) =>
  `<label class="town">În jur<select id="f-km" data-f="km">${options([["", only], ...["10", "20", "50"].map((k) => [k, `Până la ${k} km`])], app.filters.km)}</select></label>`;
const townOptions = (towns, all) => {
  const v = app.filters.city,
    group = (t, l) =>
      l.length
        ? `<optgroup label="${t}">${options(
            l.map((x) => [x, x]),
            v,
          )}</optgroup>`
        : "",
    rest = all.filter((x) => !towns.includes(x));
  if (v && !towns.includes(v) && !rest.includes(v)) rest.unshift(v);
  return options([["", "Tot județul"]], v) + group("Cu anunțuri", towns) + group("Alte localități", rest);
};
export function renderChips() {
  const c = (k, v, n) =>
    `<button class="chip" data-a="chip" data-k="${k}" data-id="${v}" aria-pressed="${app.filters[k] === v}">${n}</button>`;
  // La București se alege sectorul, la județe localitatea. Cele cu anunțuri apar primele.
  const towns = [
    ...new Set(
      app.data.ads
        .flatMap(points)
        .filter((x) => x.county === app.filters.county)
        .map((x) => x.city),
    ),
  ].sort((a, b) => a.localeCompare(b, "ro"));
  const places =
    app.filters.county === "B"
      ? c("city", "", "Tot Bucureștiul") +
        SECTORS.map((x, i) => c("city", x, `Sectorul ${i + 1}`)).join("") +
        c("city", "București", "Sector necunoscut") +
        (app.filters.city ? "" : around("Doar București")) +
        '<span style="flex-basis:100%"></span>'
      : app.filters.county
        ? `<label class="town">Localitate<select id="f-city" data-f="city">${townOptions(towns, [])}</select></label>${app.filters.city ? around("Doar localitatea") : ""}<span style="flex-basis:100%"></span>`
        : "";
  $("#pl").innerHTML = places + (app.filters.county ? areaButton(app.filters.county) : "");
  $("#ch").innerHTML =
    c("t", "", "Toate") +
    c("t", "l", "Pierdute") +
    c("t", "f", "Găsite") +
    c("t", "m", "Ale mele") +
    '<span style="flex-basis:100%"></span>' +
    c("cat", "", "Orice categorie") +
    Object.entries(CATEGORIES)
      .map(([k, n]) => c("cat", k, n))
      .join("");
  const { county } = app.filters;
  if (county && county !== "B")
    loadLocalities(county)
      .then((all) => {
        if (app.filters.county === county && $("#f-city")) $("#f-city").innerHTML = townOptions(towns, all);
      })
      .catch(() => {});
}
