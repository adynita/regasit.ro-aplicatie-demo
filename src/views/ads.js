import { CATEGORIES, COUNTIES, ROMANIA_PATH, SECTORS } from "../constants.js";
import { app, isMine, myMatches } from "../state.js";
import { $, countLabel, escapeHtml, fold } from "../utils.js";
import { card, counties, countyName, name, options } from "./shared.js";

export const filteredAds = () =>
  app.data.ads
    .filter(
      (a) =>
        (!app.filters.t || (app.filters.t === "m" ? isMine(a) : a.t === app.filters.t)) &&
        (!app.filters.cat || a.cat === app.filters.cat) &&
        (!app.filters.county || a.county === app.filters.county) &&
        (!app.filters.city || a.city === app.filters.city) &&
        (!app.filters.from || a.date >= app.filters.from) &&
        (!app.filters.to || a.date <= app.filters.to) &&
        fold(app.filters.q)
          .split(/\s+/)
          .every((w) => fold([a.title, a.desc, a.area, a.city, countyName(a)].join(" ")).includes(w)),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
export function romaniaMap() {
  const n = (c) => app.data.ads.filter((a) => a.county === c && !a.closed).length;
  // Județele cu anunțuri se desenează ultimele, ca să fie deasupra punctelor goale.
  const list = Object.entries(COUNTIES)
    .map(([c, v]) => [c, v, n(c)])
    .sort((a, b) => a[2] - b[2]);
  return `<svg id="map" viewBox="-2 0 644 460" role="group" aria-label="Harta României cu numărul de anunțuri pe județ"><path d="${ROMANIA_PATH}"/>${list
    .map(([c, [t, x, y], k]) => {
      const on = app.filters.county === c;
      return `<g role="button" tabindex="0" data-a="county" data-id="${c}" class="${on ? "on" : ""}${k ? "" : " zero"}" aria-pressed="${on}" aria-label="${t}: ${countLabel(k, "anunț", "anunțuri")}"><title>${t}: ${countLabel(k, "anunț", "anunțuri")}</title><circle class="hit" cx="${x}" cy="${y}" r="16"/><circle cx="${x}" cy="${y}" r="${k ? 16 : 5}"/>${k ? `<text class="c" x="${x}" y="${y + 6}">${k}</text>` : ""}${k || on ? `<text class="l" x="${x}" y="${y - 21}" text-anchor="middle">${t}</text>` : ""}</g>`;
    })
    .join("")}</svg>`;
}
export function renderResults() {
  const r = filteredAds();
  $("#res").innerHTML =
    `<div class="rowx"><b aria-live="polite">${countLabel(r.length, "anunț", "anunțuri")}</b>${Object.values(app.filters).some(Boolean) ? '<button class="lnk" data-a="clear">Șterge filtrele</button>' : ""}</div>` +
    (r.length
      ? `<div class="grid">${r.map(card).join("")}</div>`
      : `<div class="empty"><h3>Niciun anunț pentru filtrele alese</h3><p>Publică un anunț și te anunțăm când apare ceva asemănător.</p><a class="b k" href="#pierdut">Publică „Am pierdut”</a></div>`);
}
export function renderAds() {
  const m = myMatches().filter((m) => !app.data.seen.includes(m.id));
  $("#hero").innerHTML =
    `<div class="hero"><div><h1>Spune ce ai pierdut sau ce ai găsit</h1><p>Comparăm anunțurile între ele și te anunțăm când două se potrivesc.</p><div class="two"><button class="big" data-a="go" data-id="pierdut">Am pierdut<small>Caută și publică un anunț</small></button><button class="big f" data-a="go" data-id="gasit">Am găsit<small>Ajută proprietarul să afle</small></button></div></div>${romaniaMap()}</div>`;
  $("#app").innerHTML =
    (m.length
      ? `<div class="alert"><p><b>${m.length === 1 ? "O potrivire nouă" : m.length + " potriviri noi"} pentru anunțurile tale.</b> ${m.map((x) => name(isMine(x.l) ? x.l : x.f)).join("; ")}</p><a class="b" href="#potriviri">Vezi potrivirile</a></div>`
      : "") +
    `<h2>Anunțuri recente</h2><div class="fil"><label>Caută<input id="f-q" data-f="q" type="search" placeholder="ex. căști negre sau un sat" value="${escapeHtml(app.filters.q)}"></label><label>Județ<select id="f-county" data-f="county">${options([["", "Toată țara"], ...counties], app.filters.county)}</select></label><label>De la data<input id="f-from" data-f="from" type="date" value="${app.filters.from}"></label><label>Până la data<input id="f-to" data-f="to" type="date" value="${app.filters.to}"></label></div><div class="chips" id="ch"></div><div id="res"></div>`;
  renderChips();
  renderResults();
}
export function renderChips() {
  const c = (k, v, n) =>
    `<button class="chip" data-a="chip" data-k="${k}" data-id="${v}" aria-pressed="${app.filters[k] === v}">${n}</button>`;
  // La București se alege sectorul, la județe una dintre localitățile care au anunțuri.
  const towns = [
    ...new Set(app.data.ads.filter((a) => a.county === app.filters.county).map((a) => a.city)),
  ].sort((a, b) => a.localeCompare(b, "ro"));
  const places =
    app.filters.county === "B"
      ? c("city", "", "Tot Bucureștiul") +
        SECTORS.map((x, i) => c("city", x, `Sectorul ${i + 1}`)).join("") +
        c("city", "București", "Sector necunoscut") +
        '<span style="flex-basis:100%"></span>'
      : app.filters.county && towns.length
        ? `<label class="town">Localitate<select id="f-city" data-f="city">${options([["", "Tot județul"], ...towns.map((x) => [x, x])], app.filters.city)}</select></label><span style="flex-basis:100%"></span>`
        : "";
  $("#ch").innerHTML =
    places +
    c("t", "", "Toate") +
    c("t", "l", "Pierdute") +
    c("t", "f", "Găsite") +
    c("t", "m", "Ale mele") +
    '<span style="flex-basis:100%"></span>' +
    c("cat", "", "Orice categorie") +
    Object.entries(CATEGORIES)
      .map(([k, n]) => c("cat", k, n))
      .join("");
}
