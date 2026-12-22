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

// Coordonatele tuturor localităților. Se încarcă doar când cineva caută „în jur”.
let coords;
const loadCoords = () =>
  (coords ||= fetch("./coordonate.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .catch((e) => {
      coords = null;
      throw e;
    }));
// Sectoarele sunt tratate ca un singur loc.
export const placeKey = (county, city) => (county === "B" ? "B|București" : `${county}|${city}`);
export function placesWithin(all, county, city, km) {
  const from = all[county]?.[county === "B" ? "București" : city],
    found = new Set();
  if (!from) return null;
  const rad = Math.PI / 180,
    kx = 111.32 * Math.cos(from[0] * rad); // la distanțe mici, Pământul e aproape plat
  for (const [c, list] of Object.entries(all))
    for (const [n, [lat, lng]] of Object.entries(list))
      if (Math.hypot((lat - from[0]) * 111.2, (lng - from[1]) * kx) <= km) found.add(placeKey(c, n));
  return found;
}
export const loadNearby = async (county, city, km) => placesWithin(await loadCoords(), county, city, km);
