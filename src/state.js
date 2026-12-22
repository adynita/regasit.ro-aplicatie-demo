import { LIVE, fetchAll, fetchChats } from "./backend.js";
import { createDemoData } from "./demo-data.js";
import { countyOf } from "./constants.js";
import { loadCoords } from "./localities.js";
import { findMatches } from "./matching.js";

// Starea aplicației. În modul demo stă toată în localStorage. În modul live, anunțurile și mesajele
// vin de pe server, iar în browser rămân doar ciornele și ce ai văzut deja.
export const app = { data: null, filters: null, type: "l", currentChat: null, editing: false };
// Modificarea unui anunț are ciorna ei, ca să nu strice un anunț nou început.
export const draftKey = () => (app.editing ? "edit" : app.type);
// Fotografiile aduse de pe server, după id.
export const photos = new Map();
export const emptyFilters = () => ({ q: "", t: "", cat: "", county: "", city: "", km: "", from: "", to: "" });
app.filters = emptyFilters();
const KEY = LIVE ? "regasit-live" : "pierdut-gasit-demo";
export function load() {
  try {
    app.data = JSON.parse(localStorage.getItem(KEY));
  } catch {}
  if (app.data?.v !== 1) app.data = LIVE ? { v: 1, seen: [], draft: {}, read: {} } : createDemoData();
  for (const a of app.data.ads || []) a.county ||= countyOf(a.city); // date demo salvate înainte de județe
  if (LIVE) Object.assign(app.data, { ads: [], chats: [] });
}
export const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(LIVE ? { ...app.data, ads: undefined, chats: undefined } : app.data));
  } catch {}
};
// Potrivirea pe traseu are nevoie de coordonate. Le încarcă doar dacă există anunțuri „Pe drum”.
export const prepareRoutes = () =>
  app.data.ads.some((a) => a.via) && app.data.ads.some(isMine) ? loadCoords().catch(() => {}) : null;
// Aduce datele de pe server. Întoarce true dacă s-a schimbat ceva.
export async function refresh(chatsOnly) {
  const next = chatsOnly ? { ads: app.data.ads, chats: await fetchChats() } : await fetchAll();
  const changed =
    !app.loaded || JSON.stringify(next) !== JSON.stringify({ ads: app.data.ads, chats: app.data.chats });
  Object.assign(app.data, next);
  await prepareRoutes();
  if (!chatsOnly) app.loaded = true;
  return changed;
}
export const unreadChats = () =>
  LIVE ? app.data.chats.filter((c) => c.ms.length > (app.data.read[c.id] || 0)).length : 0;
export const findAd = (id) => app.data.ads.find((a) => a.id === id);
export const isMine = (a) => a.by === "Tu";
export const matches = () => findMatches(app.data.ads);
export const myMatches = () => matches().filter((m) => isMine(m.l) !== isMine(m.f));
