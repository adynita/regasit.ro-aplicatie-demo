import { SECTORS } from "./constants.js";
import { fold } from "./utils.js";

// Localitățile fiecărui județ stau în fișiere separate și se încarcă doar la nevoie.
const cache = new Map();
export function loadLocalities(county) {
  if (county === "B") return Promise.resolve(["București", ...SECTORS]);
  if (!cache.has(county))
    cache.set(
      county,
      fetch(`./localitati/${county}.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
        .catch((e) => {
          cache.delete(county);
          throw e;
        }),
    );
  return cache.get(county);
}
const key = (s) => fold(s).replace(/[-\s.]+/g, " ").trim();
// Întoarce numele oficial sau un mesaj de eroare, dacă textul nu indică o singură localitate.
export function findLocality(list, text) {
  const k = key(text),
    exact = list.find((x) => key(x) === k);
  if (!k) return { error: "Scrie localitatea." };
  if (exact) return { name: exact };
  const same = list.filter((x) => key(x.replace(/ \(.*\)$/, "")) === k);
  if (same.length === 1) return { name: same[0] };
  return {
    error: same.length
      ? "Sunt mai multe localități cu acest nume în județ. Alege-o din listă pe cea din comuna potrivită."
      : "Nu găsesc localitatea în acest județ. Alege una din listă.",
  };
}
