// Funcția de server „notify”: primește de la baza de date (private.notify) ce s-a întâmplat și trimite notificările.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { loadCoords, points } from "../../../src/localities.js";
import { adminEmail, forMessage, forNewAd, forReport, matchEmail } from "./recipients.js";

const db = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const get = async (q) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};
const COLS =
  "id,owner,t,cat,title,desc:descr,county,city,area,via,county2,city2,stops,date,ini,closed,hidden,resolved_at";

async function recipients(kind, id, site) {
  // La modificări pleacă doar e-mailul către administrator.
  if (kind === "edit") return [];
  const admins = (await get(db.from("admins").select("user_id"))).map((x) => x.user_id);
  if (kind === "msg") {
    const msg = await get(db.from("messages").select("sender,chat").eq("id", id).single());
    const chat = await get(db.from("chats").select("id,ad,starter").eq("id", msg.chat).single());
    return forMessage(msg, chat, await get(db.from("ads").select("title,owner,demo").eq("id", chat.ad).single()));
  }
  const ad = await get(db.from("ads").select(COLS).eq("id", id).single());
  if (kind === "report") return forReport(ad, admins);
  const counties = [...new Set(points(ad).map((p) => p.county))];
  const areas = await get(db.from("area_alerts").select("user_id,county").in("county", counties));
  return forNewAd(ad, await candidates(ad, site), admins, areas);
}

// Anunțurile active cu care se poate potrivi. Încarcă și coordonatele, dacă vreunul e „Pe drum”.
async function candidates(ad, site) {
  const others = await get(
    db.from("ads").select(COLS).eq("cat", ad.cat).neq("t", ad.t).eq("hidden", false).eq("closed", false).limit(1000),
  );
  if (site && [ad, ...others].some((a) => a.via)) await loadCoords(site + "/coordonate.json").catch(() => {});
  return others;
}

// Trimite prin Resend. Cheia stă doar în secretele funcției (RESEND_API_KEY). Fără domeniu verificat, Resend acceptă
// numai adresa contului Resend ca destinatar.
async function send(key, to, mail, once) {
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key.trim()}`,
        "Content-Type": "application/json",
        "User-Agent": "notify/1.0",
        ...(once && { "Idempotency-Key": once }),
      },
      body: JSON.stringify({ from: "regasit.ro <onboarding@resend.dev>", to: [to], ...mail }),
      signal: AbortSignal.timeout(10000),
    });
    if (r.ok) return "trimis";
    console.error("email", r.status, (await r.text()).slice(0, 200));
    return "eroare " + r.status;
  } catch (e) {
    console.error("email", e.message);
    return "eroare";
  }
}

// E-mail despre anunț și, la un anunț nou sau modificat, încă unul cu potrivirile lui.
async function emailAdmin(kind, id, cfg) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key || !cfg.admin_email) return "oprit";
  try {
    const ad = await get(db.from("ads").select(COLS).eq("id", id).single());
    // La raportări și modificări nu punem cheie: se pot repeta pentru același anunț.
    const out = { anunt: await send(key, cfg.admin_email, adminEmail(ad, cfg.site, kind), kind === "ad" && "anunt-" + id) };
    if (kind !== "report") {
      const mail = matchEmail(ad, await candidates(ad, cfg.site), cfg.site);
      if (mail) out.potrivire = await send(key, cfg.admin_email, mail, kind === "ad" && "potrivire-" + id);
    }
    return out;
  } catch (e) {
    console.error("email", e.message);
    return "eroare";
  }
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
    const email = kind === "msg" ? undefined : await emailAdmin(kind, id, cfg);
    webpush.setVapidDetails(cfg.site, vapid.publicKey, vapid.privateKey);
    const list = await recipients(kind, id, cfg.site);
    // Pe rând, câte 100 de persoane: lista ajunge în adresa cererii, care are lungime limitată.
    const users = [...new Set(list.map((x) => x.user))],
      subs = [];
    for (let i = 0; i < users.length; i += 100)
      subs.push(...(await get(db.from("push_subs").select("*").in("user_id", users.slice(i, i + 100)))));
    const result = { recipients: list.length, sent: 0, gone: 0, failed: 0, email };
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
