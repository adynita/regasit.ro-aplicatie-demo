import { LIVE, pushKey, removePush, savePush } from "./backend.js";

// Notificări în browser. Stări: "" (nu se poate), "ios" (trebuie adăugat pe ecranul principal), "off", "on", "denied", "brave" (Brave are oprit serviciul de notificări).
export let pushState = "";
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
export async function initPush() {
  if (!LIVE) return;
  if (!supported()) {
    pushState = isIos() ? "ios" : "";
    return;
  }
  const reg = await navigator.serviceWorker.register("./sw.js");
  const sub = await reg.pushManager.getSubscription();
  pushState = Notification.permission === "denied" ? "denied" : sub ? "on" : "off";
}
const toBytes = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    pushState = permission === "denied" ? "denied" : "off";
    throw new Error("Browserul nu are voie să îți arate notificări. Poți schimba asta din setările lui.");
  }
  const key = await pushKey();
  if (!key) throw new Error("Notificările nu sunt încă pornite pe server.");
  const reg = await navigator.serviceWorker.ready;
  let sub;
  try {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
  } catch (e) {
    console.error(e);
    if (navigator.brave) {
      pushState = "brave";
      throw new Error("Brave are notificările oprite din setări. Vezi pașii de pe pagină.");
    }
    throw new Error("Browserul nu a putut porni notificările. Încearcă din nou sau din alt browser.");
  }
  try {
    await savePush(sub.toJSON());
  } catch (e) {
    await sub.unsubscribe().catch(() => {});
    throw e;
  }
  pushState = "on";
}
export async function disablePush(keepServer) {
  if (!LIVE || !supported()) return;
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (sub) {
    if (!keepServer) await removePush(sub.endpoint).catch(() => {});
    await sub.unsubscribe();
  }
  if (pushState === "on") pushState = "off";
}
// După intrarea în alt cont, abonarea dispozitivului trece la contul nou. Dacă nu reușește, o oprim,
// ca ecranul să nu spună „pornite” în timp ce notificările se duc la contul vechi.
export async function movePush() {
  if (!LIVE || !supported()) return;
  try {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) await savePush(sub.toJSON());
  } catch (e) {
    console.error(e);
    await disablePush(true).catch(() => {});
  }
}
export const pushBox = () => {
  const box = (t, b = "") => `<div class="note push"><p>${t}</p>${b}</div>`;
  if (pushState === "off")
    return box(
      "<b>Vrei să afli imediat?</b> Primești o notificare la o potrivire sau la un mesaj nou, chiar dacă site-ul e închis.",
      '<button class="b k" data-a="push">Anunță-mă</button>',
    );
  if (pushState === "on")
    return box("Notificările sunt pornite pe acest dispozitiv.", '<button class="lnk" data-a="unpush">Oprește-le</button>');
  if (pushState === "denied")
    return box("Notificările sunt blocate în browser. Le poți permite din setările lui, la acest site.");
  if (pushState === "brave")
    return box(
      "<b>Brave are oprit serviciul prin care vin notificările.</b> Ca să îl pornești:<br>1. Scrie în bara de adresă <b>brave://settings/privacy</b> și apasă Enter.<br>2. Pornește „Use Google services for push messaging” (serviciile Google pentru mesaje push).<br>3. Închide complet Brave, deschide-l din nou și apasă aici „Anunță-mă”.<br>Setarea e valabilă pentru toate site-urile cărora le permiți notificări. Dacă nu vrei să o pornești, folosește alt browser.",
      '<button class="b k" data-a="push">Încearcă din nou</button>',
    );
  if (pushState === "ios")
    return box(
      "<b>Notificări pe iPhone:</b> apasă butonul de partajare din Safari, apoi „Adaugă pe ecranul principal”. Deschide site-ul de acolo și apasă „Anunță-mă”. Site-ul deschis de acolo are alt cont, deci publică anunțurile tot de acolo.",
    );
  return "";
};
