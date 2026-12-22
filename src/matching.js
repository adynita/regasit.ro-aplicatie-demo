import { COUNTIES, NEIGHBOURS } from "./constants.js";
import { daysBetween, fold } from "./utils.js";

// Potrivire: aceeași categorie și același județ sau unul vecin sunt obligatorii. Altă localitate scade scorul,
// iar alt județ îl scade și mai mult. Apoi contează cuvintele comune și data.
const STOP_WORDS = new Set(
  "pentru care este sunt fara langa gasit gasita gasite pierdut pierduta pierdute foarte unde avea unei unui doua trei mare mici mari raspunde seara cred".split(
    " ",
  ),
);
export const keywords = (a) => {
  const m = new Map();
  for (const o of (a.title + " " + a.desc)
    .normalize("NFC")
    .toLowerCase()
    .match(/[\p{L}\d]{4,}/gu) || []) {
    const w = fold(o);
    if (!STOP_WORDS.has(w)) m.set(w.slice(0, 5), o);
  }
  return m;
};
export function match(l, f) {
  const home = l.county === f.county;
  if (l.cat !== f.cat || l.closed || f.closed || daysBetween(l.date, f.date) < 0) return null;
  if (!home && !NEIGHBOURS[l.county]?.includes(f.county)) return null;
  const n = daysBetween(l.date, f.date),
    near = n <= 7 ? 15 : n <= 30 ? 8 : 0,
    // În București, un sector necunoscut se potrivește cu oricare, iar altul scade puțin scorul.
    sectors = home && l.county === "B" && l.city !== f.city,
    same = home && (l.city === f.city || (sectors && [l.city, f.city].includes("București"))),
    place = (a) => {
      const c = COUNTIES[a.county][0];
      return c === a.city || a.county === "B" ? a.city : `${a.city}, ${c}`;
    },
    why = [
      "aceeași categorie",
      same
        ? sectors
          ? "București"
          : l.city
        : sectors
          ? `București, sectoare diferite (${l.city.slice(-1)} / ${f.city.slice(-1)})`
          : home
          ? `același județ, altă localitate (${l.city} / ${f.city})`
          : `județe apropiate (${place(l)} / ${place(f)})`,
    ];
  let s = 40 + near - (same ? 0 : sectors ? 5 : home ? 15 : 25);
  if (l.cat === "acte") {
    if (l.title !== f.title || fold(l.ini) !== fold(f.ini)) return null;
    s += 40;
    why.push("același tip de act", "aceleași inițiale");
  } else {
    const A = keywords(l),
      B = keywords(f),
      c = [...A.keys()].filter((k) => B.has(k));
    if (!c.length) return null;
    s += Math.min(40, c.length * 10);
    why.push("cuvinte comune: " + c.map((k) => B.get(k)).join(", "));
  }
  why.push(
    n === 0 ? "aceeași zi" : n === 1 ? "găsit la o zi după pierdere" : `găsit la ${n} zile după pierdere`,
  );
  return s >= 60 ? { l, f, s, why, id: l.id + f.id } : null;
}
export const findMatches = (ads) => {
  const r = [];
  for (const l of ads)
    if (l.t === "l")
      for (const f of ads)
        if (f.t === "f") {
          const m = match(l, f);
          if (m) r.push(m);
        }
  return r.sort((a, b) => b.s - a.s);
};
