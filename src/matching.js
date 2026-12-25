import { COUNTIES, NEIGHBOURS } from "./constants.js";
import { coordsNow, kmFromRoute, placeKey, points } from "./localities.js";
import { synonym } from "./synonyms.js";
import { daysBetween, fold } from "./utils.js";

// Potrivire: aceeași categorie și același județ sau unul vecin sunt obligatorii. Altă localitate scade scorul,
// iar alt județ îl scade și mai mult. Anunțurile „Pe drum” se compară după capete și traseu. Apoi contează cuvintele comune și data.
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
    if (STOP_WORDS.has(w)) continue;
    const group = synonym(a.cat, w);
    m.set(group ? "=" + group : w.slice(0, 5), o);
  }
  return m;
};
const place = (a) => {
  const c = COUNTIES[a.county][0];
  return c === a.city || a.county === "B" ? a.city : `${a.city}, ${c}`;
};
// Cât scade scorul între două locuri și de ce. null dacă sunt prea departe.
function compare(l, f) {
  const home = l.county === f.county;
  if (!home && !NEIGHBOURS[l.county]?.includes(f.county)) return null;
  if (!home) return { less: 25, why: `județe apropiate (${place(l)} / ${place(f)})` };
  if (l.city === f.city) return { less: 0, why: l.city };
  if (l.county !== "B") return { less: 15, why: `același județ, altă localitate (${l.city} / ${f.city})` };
  // În București, un sector necunoscut se potrivește cu oricare, iar altul scade puțin scorul.
  return [l.city, f.city].includes("București")
    ? { less: 0, why: "București" }
    : { less: 5, why: `București, sectoare diferite (${l.city.slice(-1)} / ${f.city.slice(-1)})` };
}
const ROUTE_KM = 25;
const route = (a) => `${a.city} → ${a.city2}`;
// Același număr de cursă (minimum 3 cifre) sau aceeași firmă.
function sameLine(l, f) {
  if (!l.via || !f.via || !l.area || !f.area) return false;
  const nr = (a) => a.area.match(/\d{3,}/g) || [];
  return fold(l.area).trim() === fold(f.area).trim() || nr(l).some((x) => nr(f).includes(x));
}
// Ca „compare”, dar pentru anunțuri „Pe drum”: contează capetele, stațiile și localitățile de pe traseu.
function compareRoutes(l, f) {
  const L = points(l),
    F = points(f),
    all = [],
    isEnd = (list, i) => i === 0 || i === list.length - 1,
    ends = (list) =>
      [list[0], list.at(-1)]
        .map((x) => placeKey(x.county, x.city))
        .sort()
        .join();
  if (l.via && f.via && ends(L) === ends(F)) all.push({ less: 0, why: `același traseu (${route(l)})` });
  L.forEach((a, i) =>
    F.forEach((b, k) => {
      const c = compare(a, b);
      if (!c) return;
      const end = (!l.via || isEnd(L, i)) && (!f.via || isEnd(F, k));
      all.push(
        c.less
          ? c
          : { less: l.via && f.via ? 5 : 0, why: `${end ? "la un capăt al drumului" : "la o stație de pe drum"} (${c.why})` },
      );
    }),
  );
  for (const [r, R, P] of [
    [l, L, F],
    [f, F, L],
  ])
    if (r.via)
      for (const p of P) {
        const km = kmFromRoute(coordsNow, p, R);
        if (km !== null && km <= ROUTE_KM) all.push({ less: 10, why: `pe traseul ${route(r)}, la ${place(p)}` });
      }
  return all.sort((a, b) => a.less - b.less)[0] || null;
}
export function match(l, f) {
  if (l.cat !== f.cat || l.closed || f.closed || daysBetween(l.date, f.date) < 0) return null;
  const where = l.via || f.via ? compareRoutes(l, f) : compare(l, f);
  if (!where) return null;
  const n = daysBetween(l.date, f.date),
    near = n <= 7 ? 15 : n <= 30 ? 8 : 0,
    why = ["aceeași categorie", where.why];
  let s = 40 + near - where.less;
  if (sameLine(l, f)) {
    s += 10;
    why.push("același număr de cursă sau aceeași firmă");
  }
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
    // La sinonime scrise diferit arătăm ambele cuvinte.
    const shown = (k) => (k[0] === "=" && fold(A.get(k)) !== fold(B.get(k)) ? `${A.get(k)} = ${B.get(k)}` : B.get(k));
    why.push("cuvinte comune: " + c.map(shown).join(", "));
  }
  why.push(
    n === 0 ? "aceeași zi" : n === 1 ? "găsit la o zi după pierdere" : `găsit la ${n} zile după pierdere`,
  );
  s = Math.min(95, s);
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
