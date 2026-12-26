// La publicare (de exemplu pe Cloudflare Pages) scrie public/config.js din variabila REGASIT_CONFIG,
// un JSON cu url, key, operator și contact. Local, fără variabilă, fișierul existent rămâne neatins.
import { writeFileSync } from "node:fs";

const raw = process.env.REGASIT_CONFIG;
const out = new URL("../public/config.js", import.meta.url);
if (process.env.CF_PAGES && process.env.CF_PAGES_BRANCH !== "main") {
  // Preview: mereu mod demo, cu anunțuri inventate, chiar dacă variabila există. Nu atinge baza reală.
  writeFileSync(out, "window.REGASIT_CONFIG = {};\n");
} else if (!raw) {
  // Fără ea, site-ul publicat ar porni în modul demo, cu anunțuri inventate.
  if (process.env.CF_PAGES) throw new Error("Lipsește variabila REGASIT_CONFIG.");
} else {
  const cfg = JSON.parse(raw);
  if (!/^https:\/\/\S+$/.test(cfg.url) || !/^sb_publishable_/.test(cfg.key))
    throw new Error("REGASIT_CONFIG are nevoie de url și de cheia publishable (nu cea secret).");
  writeFileSync(out, `window.REGASIT_CONFIG = ${JSON.stringify(cfg)};\n`);
}
