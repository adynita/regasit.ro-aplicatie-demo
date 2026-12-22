import { createClient } from "@supabase/supabase-js";

// Legătura cu Supabase. Fără config.js completat, aplicația rămâne în modul demo.
const cfg = globalThis.REGASIT_CONFIG || {};
export const LIVE = !!(cfg.url && cfg.key);
export const CONTACT = cfg.contact || "";
export const OPERATOR = cfg.operator || "";
const db = LIVE ? createClient(cfg.url, cfg.key) : null;

async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (!error) return data;
  console.error(name, error);
  // P0001 = mesaj scris de noi în schema.sql, deci potrivit pentru utilizator.
  throw new Error(error.code === "P0001" ? error.message : "Nu am putut contacta serverul. Încearcă din nou.");
}
const signedIn = async () => !!(await db.auth.getSession()).data.session;
let signingIn;
// Contul anonim se creează abia la prima acțiune, nu la simpla vizită.
const ensureUser = () =>
  (signingIn ??= (async () => {
    if (await signedIn()) return;
    const { error } = await db.auth.signInAnonymously();
    if (error) {
      console.error(error);
      throw new Error("Nu am putut porni sesiunea. Încearcă din nou peste câteva minute.");
    }
  })().finally(() => (signingIn = null)));
const write = async (name, args) => {
  await ensureUser();
  return rpc(name, args);
};

export async function fetchAll() {
  const [ads, chats] = await Promise.all([rpc("list_ads"), fetchChats()]);
  return { ads: ads.map(({ mine, ...a }) => ({ ...a, by: mine ? "Tu" : "un utilizator" })), chats };
}
export const fetchChats = async () => ((await signedIn()) ? rpc("my_chats") : []);
export const getPhoto = (id) => rpc("get_photo", { ad_id: id });
export const publishAd = (a) => write("publish_ad", { a });
export const updateAd = (id, a) => write("update_ad", { ad_id: id, a });
export const setAd = (id, action) => write("set_ad", { ad_id: id, action });
export const reportAd = (id) => write("report_ad", { ad_id: id });
export const startRemoteChat = (id) => write("start_chat", { ad_id: id });
export const sendRemote = (id, body) => write("send_message", { chat_id: id, body });
export const pushKey = () => rpc("push_key");
export const savePush = (sub) => write("save_push", { sub });
export const removePush = async (url) => (await signedIn()) && rpc("remove_push", { url });
export const isAdmin = async () => LIVE && (await signedIn()) && rpc("is_admin");
export const adminAds = () => rpc("admin_ads");
export const adminSet = (id, action) => rpc("admin_set", { ad_id: id, action });
// Începutul identificatorului anonim. Nu dă acces singur; administratorul e adăugat manual în tabelul admins.
export const adminCode = async () => {
  await ensureUser();
  return (await db.auth.getSession()).data.session.user.id.slice(0, 8);
};
export const deleteMyData = async () => {
  if (!(await signedIn())) return;
  await rpc("delete_my_data");
  // Contul nu mai există pe server; uităm și sesiunea. Următoarea acțiune creează alt cont.
  await db.auth.signOut({ scope: "local" });
};
