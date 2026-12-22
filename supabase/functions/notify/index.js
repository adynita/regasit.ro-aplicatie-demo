// Funcția de server „notify”: primește de la baza de date (private.notify) ce s-a întâmplat și trimite notificările.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { loadCoords } from "../../../src/localities.js";
import { forMessage, forNewAd, forReport } from "./recipients.js";

const db = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const get = async (q) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};
const COLS =
  "id,owner,t,cat,title,desc:descr,county,city,area,via,county2,city2,stops,date,ini,closed,hidden";

async function recipients(kind, id, site) {
  const admins = (await get(db.from("admins").select("user_id"))).map((x) => x.user_id);
  if (kind === "msg") {
    const msg = await get(db.from("messages").select("sender,chat").eq("id", id).single());
    const chat = await get(db.from("chats").select("id,ad,starter").eq("id", msg.chat).single());
    return forMessage(msg, chat, await get(db.from("ads").select("title,owner").eq("id", chat.ad).single()));
  }
  const ad = await get(db.from("ads").select(COLS).eq("id", id).single());
  if (kind === "report") return forReport(ad, admins);
  const others = await get(
    db.from("ads").select(COLS).eq("cat", ad.cat).neq("t", ad.t).eq("hidden", false).eq("closed", false).limit(1000),
  );
  if (site && [ad, ...others].some((a) => a.via)) await loadCoords(site + "/coordonate.json").catch(() => {});
  return forNewAd(ad, others, admins);
}

Deno.serve(async (req) => {
  try {
    const cfg = await get(db.from("push_config").select("*").single());
    if (req.headers.get("x-hook-secret") !== cfg.hook_secret) return new Response("Interzis", { status: 403 });
    const { kind, id } = await req.json();
    let { vapid } = cfg;
    if (!vapid) {
      vapid = webpush.generateVAPIDKeys();
      await get(db.from("push_config").update({ vapid }).eq("id", true).is("vapid", null));
      ({ vapid } = await get(db.from("push_config").select("vapid").single()));
    }
    if (kind === "init") return Response.json({ ok: true });
    webpush.setVapidDetails(cfg.site, vapid.publicKey, vapid.privateKey);
    const list = await recipients(kind, id, cfg.site);
    const subs = list.length
      ? await get(db.from("push_subs").select("*").in("user_id", [...new Set(list.map((x) => x.user))]))
      : [];
    const result = { recipients: list.length, sent: 0, gone: 0, failed: 0 };
    await Promise.all(
      list.flatMap(({ user, ...n }) =>
        subs
          .filter((s) => s.user_id === user)
          .map(async (s) => {
            try {
              await webpush.sendNotification(
                { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
                JSON.stringify(n),
                { TTL: 86400 },
              );
              result.sent++;
            } catch (e) {
              // 404/410: utilizatorul a oprit notificările sau a schimbat browserul.
              if (e.statusCode === 404 || e.statusCode === 410) {
                result.gone++;
                await db.from("push_subs").delete().eq("endpoint", s.endpoint);
              } else {
                result.failed++;
                console.error("push", e.statusCode, String(e.body || e.message).slice(0, 200));
              }
            }
          }),
      ),
    );
    console.log(kind, JSON.stringify(result));
    return Response.json(result);
  } catch (e) {
    console.error(e.message);
    return new Response("Eroare", { status: 500 });
  }
});
