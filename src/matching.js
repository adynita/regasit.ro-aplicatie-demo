import { daysBetween, fold } from "./utils.js";

// Potrivire: aceeași categorie și același județ sunt obligatorii. Altă localitate din județ scade scorul,
// apoi contează cuvintele comune și data.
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
  if (l.cat !== f.cat || l.closed || f.closed || daysBetween(l.date, f.date) < 0 || l.county !== f.county)
    return null;
  const n = daysBetween(l.date, f.date),
    near = n <= 7 ? 15 : n <= 30 ? 8 : 0,
    same = l.city === f.city,
    why = ["aceeași categorie", same ? l.city : `același județ, altă localitate (${l.city} / ${f.city})`];
  let s = 40 + near - (same ? 0 : 15);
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
