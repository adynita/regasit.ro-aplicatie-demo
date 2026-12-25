import { picture } from "../art.js";
import { COUNTIES, VIA } from "../constants.js";
import { isMine } from "../state.js";
import { escapeHtml, formatDate } from "../utils.js";

export const tag = (a) =>
  `<span class="tag ${a.t}">${a.closed ? "Recuperat" : a.t === "l" ? "Pierdut" : "Găsit"}</span>${a.demo ? '<span class="tag demo">Exemplu</span>' : ""}`;
export const countyName = (a) => COUNTIES[a.county]?.[0] || "";
export const where = (a) =>
  a.via
    ? `${VIA[a.via] || ""}${a.area ? " " + escapeHtml(a.area) : ""}, ${escapeHtml(a.city)} → ${escapeHtml(a.city2)}${a.stops?.length ? ` (prin ${a.stops.map((x) => escapeHtml(x.city)).join(", ")})` : ""} · ${formatDate(a.date)}`
    : `${escapeHtml(a.city)}, ${countyName(a) && a.county !== "B" && countyName(a) !== a.city ? `jud. ${countyName(a)}, ` : ""}${escapeHtml(a.area)} · ${formatDate(a.date)}`;
export const name = (a) => escapeHtml(a.title) + (a.ini ? ", " + escapeHtml(a.ini) : "");
export const handoverStatus = (a) =>
  a.cat === "acte" && a.t === "f"
    ? (a.done ? "Predat: " : "Urmează să fie predat: ") + escapeHtml(a.place)
    : "";
export const card = (a) =>
  `<button class="card" data-a="open" data-id="${a.id}">${picture(a)}<span class="in">${tag(a)}<h3>${name(a)}</h3><span class="mut">${where(a)}</span>${isMine(a) ? '<span class="mut"><b>Anunțul tău</b></span>' : ""}${handoverStatus(a) ? `<span class="mut">${handoverStatus(a)}</span>` : ""}</span><span class="tabs" aria-hidden="true"></span></button>`;
export const options = (o, v) =>
  o
    .map(
      ([k, n]) => `<option value="${escapeHtml(k)}"${k === v ? " selected" : ""}>${escapeHtml(n)}</option>`,
    )
    .join("");
export const counties = Object.entries(COUNTIES)
  .map(([k, [n]]) => [k, n])
  .sort((a, b) => a[1].localeCompare(b[1], "ro"));
