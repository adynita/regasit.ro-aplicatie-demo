import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

// Rulează schema.sql pe un Postgres local, cu un „auth” ca în Supabase.
export async function createDb() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key, is_anonymous boolean not null default true, created_at timestamptz not null default now(), last_sign_in_at timestamptz);
    create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, updated_at timestamptz, refreshed_at timestamp);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  for (const f of ["schema.sql", "002_sterge_identificatorul.sql", "003_curatare_zilnica.sql", "004_judete.sql", "005_pe_drum.sql", "006_statii.sql", "007_notificari_moderare.sql", "008_repara_notificarea.sql", "009_email_administrator.sql", "010_editare_anunt.sql", "011_email_la_modificare.sql", "012_editare_categorie.sql", "013_alerte_previzualizare_captcha.sql", "014_anunt_mutare.sql", "015_cont_email.sql", "016_anunturi_exemplu.sql", "017_termene_pastrare.sql"])
    await db.exec(readFileSync(new URL("../supabase/" + f, import.meta.url), "utf8"));
  return db;
}
export const as = (db, uid, sql, params) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [uid || ""]);
    await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
    return (await tx.query(sql, params)).rows;
  });
const U = [1, 2, 3, 4, 5].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
const found = {
  t: "f", cat: "portofele", title: "Portofel maro", desc: "Portofel maro din piele", city: "Sibiu", area: "Centru",
  date: "2026-01-02", q: "Ce monedă e în el?", ans: "coroană", pic: "wallet", col: "#8a5230",
};
const doc = { t: "f", cat: "acte", title: "Pașaport", city: "Sibiu", area: "Centru", date: "2026-01-02", ini: "A. M.", place: "Unitate de poliție", pic: "id", col: "#7ba7d9" };

test("baza de date", async (t) => {
  const db = await createDb();
  for (const u of U) await db.query("insert into auth.users values ($1)", [u]);
  const pub = async (u, a) => (await as(db, u, "select publish_ad($1) r", [a]))[0].r;
  const list = async (u) => (await as(db, u, "select list_ads() r"))[0].r;
  const chats = async (u) => (await as(db, u, "select my_chats() r"))[0].r;
  const say = (u, c, m) => as(db, u, "select send_message($1, $2)", [c, m]);
  const id = await pub(U[0], found);

  await t.test("anunțul e văzut de toți, fără răspuns și autor", async () => {
    const [a] = await list(null);
    assert.equal(a.id, id);
    assert.equal(a.mine, false);
    assert.equal((await list(U[0]))[0].mine, true);
    assert.doesNotMatch(JSON.stringify(a), /coroan|0000-4000|Ce monedă/);
  });
  await t.test("tabelele și scrierea anonimă sunt închise", async () => {
    for (const tb of ["ads", "ad_answers", "chats", "messages", "reports"])
      for (const u of [null, U[1]]) await assert.rejects(as(db, u, `select * from ${tb}`), /permission denied/);
    await assert.rejects(pub(null, found), /permission denied/);
  });
  await t.test("regulile de publicare", async () => {
    await assert.rejects(pub(U[0], { ...found, desc: "sună la 0722 123 456" }), /telefonul/);
    await assert.rejects(pub(U[0], { ...found, desc: "scrie la a@b.ro acum" }), /e-mailul/);
    await assert.rejects(pub(U[0], { ...found, desc: "cnp 1960101123456 aici" }), /CNP/);
    await assert.rejects(pub(U[0], { ...found, col: '"><script>' }), /regulile/);
    await assert.rejects(pub(U[0], { ...found, photo: "https://x.ro/a.jpg" }), /regulile/);
    await assert.rejects(pub(U[0], { ...doc, desc: "seria SB 123456" }), /seria/);
    await assert.rejects(pub(U[0], { ...doc, photo: "data:image/jpeg;base64,AAAA" }), /regulile/);
    await assert.rejects(pub(U[0], { ...doc, ini: "Ana Maria" }), /regulile/);
    await assert.rejects(pub(U[0], { ...doc, place: "" }), /regulile/);
  });
  await t.test("sat dintr-un județ", async () => {
    const v = await pub(U[4], { ...found, county: "SV", city: "Valea Sânpetrului (com. Grebenișu de Câmpie)" });
    const l = await list(null);
    assert.equal(l.find((a) => a.id === v).county, "SV");
    assert.equal(l.find((a) => a.id === id).county, "SB"); // trimis fără județ, de o versiune veche
    await assert.rejects(pub(U[4], { ...found, county: "XX" }), /regulile/);
    await as(db, U[4], "select set_ad($1, 'delete')", [v]);
  });
  await t.test("anunț „Pe drum”", async () => {
    const ride = { ...found, area: "", via: "tren", county: "IS", city: "Iași", county2: "CJ", city2: "Cluj-Napoca" };
    const v = await pub(U[4], ride);
    const a = (await list(null)).find((x) => x.id === v);
    assert.deepEqual([a.via, a.county, a.city, a.county2, a.city2, a.area], ["tren", "IS", "Iași", "CJ", "Cluj-Napoca", ""]);
    assert.equal((await list(null)).find((x) => x.id === id).via, "");
    for (const bad of [{ via: "avion" }, { county2: "" }, { city2: "" }, { via: "" }, { county2: "IS", city2: "Iași" }])
      await assert.rejects(pub(U[4], { ...ride, ...bad }), /regulile/, JSON.stringify(bad));
    await assert.rejects(pub(U[4], { ...found, area: "" }), /regulile/);
    await assert.rejects(pub(U[4], { ...ride, area: "0722 123 456" }));
    const stop = { county: "SV", city: "Suceava" };
    const w = await pub(U[4], { ...ride, stops: [{ ...stop, extra: "x" }, { county: "BN", city: "Năsăud" }] });
    assert.deepEqual((await list(null)).find((x) => x.id === w).stops, [stop, { county: "BN", city: "Năsăud" }]);
    for (const bad of [{ stops: Array(6).fill(stop) }, { stops: [{ county: "XX", city: "Suceava" }] }, { stops: [{ county: "SV" }] }, { stops: "text" }, { via: "", county2: "", city2: "", area: "gara", stops: [stop] }])
      await assert.rejects(pub(U[4], { ...ride, ...bad }), /regulile/, JSON.stringify(bad));
    await assert.rejects(pub(U[4], { ...ride, stops: [{ county: "SV", city: "0722 123 456" }] }));
    await as(db, U[4], "select set_ad($1, 'delete')", [w]);
    await as(db, U[4], "select set_ad($1, 'delete')", [v]);
  });
  await t.test("sector din București", async () => {
    const v = await pub(U[4], { ...found, county: "B", city: "București, sectorul 3" });
    const a = (await list(null)).find((x) => x.id === v);
    assert.deepEqual([a.county, a.city], ["B", "București, sectorul 3"]);
    await as(db, U[4], "select set_ad($1, 'delete')", [v]);
  });
  await t.test("fără mesaje la acte", async () => {
    const d = await pub(U[0], doc);
    await assert.rejects(as(db, U[1], "select start_chat($1)", [d]), /La acte/);
  });
  await t.test("verificarea proprietarului și mascarea", async () => {
    const c = (await as(db, U[1], "select start_chat($1) r", [id]))[0].r;
    await say(U[1], c, "euro");
    assert.equal((await chats(U[1]))[0].wait, true);
    await say(U[1], c, "o COROANA");
    assert.equal((await chats(U[1]))[0].wait, false);
    await say(U[0], c, "sună-mă la 0722123456");
    const ms = (await chats(U[1]))[0].ms;
    assert.ok(ms.some(([w, m]) => w === "x" && m === "sună-mă la [telefon ascuns]"));
    assert.deepEqual(await chats(U[2]), []);
    await assert.rejects(say(U[2], c, "salut"), /nu mai există/);
  });
  await t.test("blocare după trei greșeli", async () => {
    const c = (await as(db, U[2], "select start_chat($1) r", [id]))[0].r;
    for (const x of ["a", "b", "c"]) await say(U[2], c, x);
    assert.equal((await chats(U[2]))[0].blocked, true);
    await assert.rejects(say(U[2], c, "coroana"), /blocată/);
  });
  await t.test("doar autorul își schimbă anunțul", async () => {
    await assert.rejects(as(db, U[1], "select set_ad($1, 'delete')", [id]), /nu e al tău/);
    await as(db, U[0], "select set_ad($1, 'close')", [id]);
    assert.equal((await list(null)).find((a) => a.id === id).closed, true);
  });
  await t.test("trei raportări ascund anunțul", async () => {
    for (const u of [U[1], U[1], U[2]]) await as(db, u, "select report_ad($1)", [id]);
    assert.ok((await list(null)).some((a) => a.id === id));
    await as(db, U[3], "select report_ad($1)", [id]);
    assert.ok(!(await list(null)).some((a) => a.id === id));
  });
  await t.test("ștergerea datelor proprii", async () => {
    await as(db, U[0], "select delete_my_data()");
    assert.deepEqual(await list(null), []);
    assert.equal((await db.query("select count(*)::int n from messages")).rows[0].n, 0);
    const left = (await db.query("select id from auth.users order by id")).rows.map((r) => r.id);
    assert.deepEqual(left, U.slice(1));
    // Contul cu e-mail se șterge și el (015).
    const mail = "00000000-0000-4000-8000-000000000008";
    await db.query("insert into auth.users (id, is_anonymous) values ($1, false)", [mail]);
    await as(db, mail, "select delete_my_data()");
    assert.equal((await db.query("select count(*)::int n from auth.users")).rows[0].n, 4);
  });
  await t.test("cuvinte obscene, la fel în browser și pe server", async () => {
    const { isRude } = await import("../src/moderation.js");
    const rude = ["ești un idiot", "MUIE", "p.u.l.a mea", "p1zda", "puuula", "fututi", "curvă", "c@cat", "du-te în cur", "morții mă-tii", "labagiule"];
    const fine = ["Portofel în curte", "curea neagră", "curs de limbă, în curs", "Câine din rasa Puli", "Shih Tzu alb", "cioară", "funcționează prost", "C. U. R.", "pulover", "IR 1661", "curățat, curbat, curvatură", "coai", "Cretești", "futonul din sufragerie"];
    for (const [l, want] of [[rude, true], [fine, false]])
      for (const s of l) {
        assert.equal(isRude(s), want, "js: " + s);
        assert.equal((await db.query("select private.is_rude($1) r", [s])).rows[0].r, want, "sql: " + s);
      }
    const names = readdirSync(new URL("../public/localitati/", import.meta.url)).flatMap((f) => JSON.parse(readFileSync(new URL("../public/localitati/" + f, import.meta.url), "utf8")));
    assert.deepEqual(names.filter(isRude), []);
    assert.deepEqual((await db.query("select x from jsonb_array_elements_text($1) x where private.is_rude(x)", [JSON.stringify(names)])).rows, []);
    await assert.rejects(pub(U[4], { ...found, desc: "Întoarce-l, idiotule!" }), /obscene/);
  });
  await t.test("administrare și notificări", async () => {
    const v = await pub(U[4], found);
    await assert.rejects(as(db, U[1], "select admin_ads()"), /Nu ai acces/);
    await assert.rejects(as(db, U[1], "select admin_set($1, 'delete')", [v]), /Nu ai acces/);
    await assert.rejects(as(db, null, "select admin_ads()"), /permission denied/);
    for (const x of ["admins", "push_subs", "push_config"])
      await assert.rejects(as(db, U[1], `select * from ${x}`), /permission denied/);
    await db.query("insert into admins values ($1)", [U[1]]);
    assert.equal((await as(db, U[1], "select is_admin() r"))[0].r, true);
    await as(db, U[1], "select admin_set($1, 'hide')", [v]);
    assert.ok(!(await list(null)).some((a) => a.id === v));
    const seen = (await as(db, U[1], "select admin_ads() r"))[0].r.find((a) => a.id === v);
    assert.equal(seen.hidden, true);
    assert.ok(!("owner" in seen));
    await as(db, U[1], "select admin_set($1, 'show')", [v]);
    assert.ok((await list(null)).some((a) => a.id === v));
    await as(db, U[1], "select admin_set($1, 'delete')", [v]);
    const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } };
    await as(db, U[1], "select save_push($1)", [sub]);
    await assert.rejects(as(db, U[1], "select save_push($1)", [{ ...sub, endpoint: "https://evil.example/x" }]), /notificări/);
    await as(db, U[2], "select remove_push($1)", [sub.endpoint]);
    assert.equal((await db.query("select * from push_subs")).rows.length, 1);
    // același dispozitiv, după intrarea în alt cont: abonarea se mută, nu se dublează
    await as(db, U[2], "select save_push($1)", [sub]);
    assert.deepEqual((await db.query("select user_id from push_subs")).rows, [{ user_id: U[2] }]);
    await as(db, U[1], "select save_push($1)", [sub]);
    for (let i = 0; i < 7; i++) await as(db, U[1], "select save_push($1)", [{ ...sub, endpoint: sub.endpoint + i }]);
    assert.equal((await db.query("select * from push_subs")).rows.length, 5);
    await db.query("delete from admins");
    await db.query("delete from push_subs");
    // chiar dacă notificarea nu poate pleca, publicarea merge
    await db.query("update push_config set hook_url = 'https://exemplu.ro'");
    await as(db, U[4], "select set_ad($1, 'delete')", [await pub(U[4], found)]);
    // cu un pg_net fals: pleacă o cerere pentru anunț, una pentru mesaj și una pentru raportare
    await db.exec(`create schema net; create table net.calls (body jsonb, headers jsonb);
      create function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as $$
        insert into net.calls values (body, headers) returning 1::bigint $$;`);
    const ad = await pub(U[4], { ...found, t: "l", q: "", ans: "" });
    const [{ c }] = await as(db, U[2], "select start_chat($1) c", [ad]);
    await say(U[2], c, "Bună, cred că l-am găsit");
    await as(db, U[3], "select report_ad($1)", [ad]);
    const calls = (await db.query("select * from net.calls")).rows;
    assert.deepEqual(calls.map((x) => x.body.kind), ["ad", "msg", "report"]);
    assert.equal(calls[0].body.id, ad);
    assert.equal(calls[2].body.id, ad);
    assert.ok(calls[0].headers["x-hook-secret"].length > 60);
    await as(db, U[4], "select set_ad($1, 'delete')", [ad]);
    await db.exec("drop schema net cascade");
  });
  await t.test("editarea anunțului", async () => {
    const id = await pub(U[4], found);
    const edit = (u, a) => as(db, u, "select update_ad($1, $2)", [id, a]);
    const row = async () => (await db.query("select title, q, photo, t, cat, (select ans from ad_answers where ad = ads.id) ans from ads where id = $1", [id])).rows[0];
    const before = await row();
    await edit(U[4], { ...found, title: "Portofel negru", q: "", ans: "", t: "l" });
    assert.deepEqual(await row(), { ...before, title: "Portofel negru" });
    await edit(U[4], { ...found, cat: "electronice", q: "", ans: "" });
    assert.equal((await row()).cat, "electronice");
    await assert.rejects(edit(U[4], { ...found, cat: "acte", title: "Carte de identitate", ini: "A. B." }), /Acte/);
    await edit(U[4], { ...found, title: "Portofel negru", q: "", ans: "" });
    await edit(U[4], { ...found, q: "Ce culoare are?", ans: "verde" });
    assert.equal((await row()).ans, "verde");
    await assert.rejects(edit(U[4], { ...found, q: "Alta?", ans: "" }), /răspunsul/);
    await assert.rejects(edit(U[4], { ...found, desc: "Ești un idiot, idiotule" }), /obscene/);
    await assert.rejects(edit(U[4], { ...found, desc: "Sună la 0740 555 123" }), /telefonul/);
    await assert.rejects(edit(U[2], found), /nu e al tău/);
    await assert.rejects(as(db, null, "select update_ad($1, $2)", [id, found]), /permission denied/);
    await as(db, U[4], "select set_ad($1, 'delete')", [id]);
  });
  await t.test("e-mail la modificare", async () => {
    await db.exec(`create schema net; create table net.calls (body jsonb);
      create function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as $$
        insert into net.calls values (body) returning 1::bigint $$;`);
    await db.query("update push_config set hook_url = 'https://exemplu.ro'");
    const id = await pub(U[4], found);
    const edit = (title) => as(db, U[4], "select update_ad($1, $2)", [id, { ...found, title, q: "", ans: "" }]);
    const kinds = async () => (await db.query("select body ->> 'kind' k from net.calls")).rows.map((x) => x.k);
    await edit(found.title);
    await as(db, U[4], "select set_ad($1, 'close')", [id]);
    assert.deepEqual(await kinds(), ["ad"]);
    await db.query("update ads set closed = false where id = $1", [id]);
    await edit("Alt titlu");
    await edit("Încă un titlu");
    assert.deepEqual(await kinds(), ["ad", "edit"]);
    await db.query("update ads set edit_mail_at = now() - interval '11 minutes' where id = $1", [id]);
    await edit("Al treilea titlu");
    assert.deepEqual(await kinds(), ["ad", "edit", "edit"]);
    await as(db, U[4], "select set_ad($1, 'delete')", [id]);
    await db.exec("drop schema net cascade");
  });
  await t.test("curățarea zilnică", async () => {
    const id = (n) => `00000000-0000-4000-9000-00000000000${n}`;
    // 1 vechi nefolosit, 2 vechi cu anunț, 3 nou, 4 vechi neanonim, 5 cu anunț expirat, 6 vechi cu conversație
    for (const [n, days, anon] of [[1, 40, true], [2, 40, true], [3, 5, true], [4, 40, false], [5, 400, true], [6, 40, true]])
      await db.query("insert into auth.users values ($1, $2, now() - $3 * interval '1 day')", [id(n), anon, days]);
    const ad = await pub(id(2), found);
    const old = await pub(id(5), found);
    await as(db, id(6), "select start_chat($1)", [ad]);
    await db.query("update ads set created_at = now() - interval '400 days' where id = $1", [old]);
    await assert.rejects(as(db, id(2), "select private.cleanup()"), /permission denied/);
    await db.query("select private.cleanup()");
    const left = (await db.query("select id from auth.users where id::text like '%-9000-%' order by id")).rows.map((r) => r.id);
    assert.deepEqual(left, [2, 3, 4, 6].map(id));
    assert.deepEqual((await db.query("select id from ads")).rows, [{ id: ad }]);
  });
  await db.close();
});

test("alerte pe județ, previzualizare și cheia captcha", async () => {
  const db = await createDb();
  for (const u of U) await db.query("insert into auth.users values ($1, true, now() - interval '40 days')", [u]);
  const set = (u, c, on = true) => as(db, u, "select set_area($1, $2)", [c, on]);
  const mine = async (u) => (await as(db, u, "select my_areas() r"))[0].r;
  for (const c of ["IS", "B", "CT", "CJ", "SB", "SB"]) await set(U[0], c);
  await assert.rejects(set(U[0], "TM"), /cel mult 5/);
  await assert.rejects(set(U[1], "x'"), /nu există/);
  await assert.rejects(set(null, "IS"), /permission denied/);
  await set(U[0], "B", false);
  assert.deepEqual(await mine(U[0]), ["CJ", "CT", "IS", "SB"]);
  assert.deepEqual(await mine(U[1]), []);
  await assert.rejects(as(db, U[1], "select * from area_alerts"), /permission denied/);
  // curățarea păstrează contul care chiar primește alerte
  await set(U[1], "IS");
  await db.query("insert into push_subs values ('https://fcm.googleapis.com/x', $1, $2, $3)", [U[0], "B".repeat(87), "a".repeat(22)]);
  await db.query("select private.cleanup()");
  assert.deepEqual((await db.query("select id from auth.users")).rows.map((x) => x.id), [U[0]]);

  const [{ id }] = await as(db, U[0], "select publish_ad($1) id", [found]);
  const share = async () => (await as(db, null, "select share_ad($1) r", [id]))[0]?.r;
  assert.deepEqual(Object.keys(await share()).sort(), ["city", "city2", "closed", "date", "desc", "hasPhoto", "ini", "t", "title", "via"]);
  await db.query("update ads set hidden = true where id = $1", [id]);
  assert.ok(!(await share()));
  assert.equal((await as(db, null, "select captcha_key() r"))[0].r, null);
});

test("anunțul despre mutare apare doar pe adresa veche", async () => {
  const db = await createDb();
  const titles = async (h) => {
    await db.query("select set_config('request.headers', $1, false)", [h]);
    return (await as(db, null, "select list_ads() r"))[0].r.map((a) => a.title);
  };
  assert.deepEqual(await titles(""), []);
  assert.deepEqual(await titles('{"origin":"https://regasit.pages.dev"}'), []);
  assert.deepEqual(await titles('{"origin":"https://regasit.ro"}'), []);
  assert.deepEqual(await titles('{"origin":"https://regasit.netlify.app"}'), ["Site-ul s-a mutat la regasit.ro"]);
});

test("contul cu e-mail: comutator și ștergere completă", async () => {
  const db = await createDb(),
    u = "00000000-0000-4000-8000-000000000009";
  await db.query("insert into auth.users (id, is_anonymous) values ($1, false)", [u]);
  assert.equal((await as(db, null, "select email_login() r"))[0].r, false);
  await as(db, u, "select delete_my_data()");
  assert.equal((await db.query("select count(*)::int n from auth.users")).rows[0].n, 0);
});

test("anunțurile de probă sunt marcate", async () => {
  const db = await createDb(),
    u = "00000000-0000-4000-8000-000000000007";
  await db.query("insert into auth.users (id) values ($1)", [u]);
  const id = (await as(db, u, "select publish_ad($1) r", [found]))[0].r;
  const one = async () => [(await as(db, null, "select list_ads() r"))[0].r[0], (await as(db, null, "select share_ad($1) r", [id]))[0].r];
  let [ad, share] = await one();
  assert.equal(ad.demo, false);
  assert.equal(share.title, found.title);
  await db.query("update ads set demo = true where id = $1", [id]);
  [ad, share] = await one();
  assert.equal(ad.demo, true);
  assert.equal(ad.area, found.area);
  assert.equal(share.title, "EXEMPLU – " + found.title);
  await db.query("select set_config('request.headers', $1, false)", ['{"origin":"https://regasit.netlify.app"}']);
  assert.equal((await as(db, null, "select list_ads() r"))[0].r[1].area, "EXEMPLU · " + found.area);
});

test("actul predat sau recuperat nu mai e public după 30 de zile", async () => {
  const db = await createDb();
  for (const u of U.slice(0, 2)) await db.query("insert into auth.users values ($1)", [u]);
  const ids = async (u) => (await as(db, u, "select list_ads() r"))[0].r.map((a) => a.id).sort();
  const pub = async (a) => (await as(db, U[0], "select publish_ad($1) r", [a]))[0].r;
  const share = async (id) => (await as(db, null, "select share_ad($1) r", [id]))[0].r;
  const age = (id, d) => db.query("update ads set resolved_at = now() - $2 * interval '1 day' where id = $1", [id, d]);
  const at = async (id) => (await db.query("select resolved_at from ads where id = $1", [id])).rows[0].resolved_at;
  const handed = await pub({ ...doc, done: true }), open = await pub(doc), lost = await pub({ ...doc, t: "l", place: "" }), wallet = await pub(found);
  assert.ok(await at(handed));
  for (const id of [open, lost, wallet]) assert.equal(await at(id), null);
  await as(db, U[0], "select set_ad($1, 'close')", [lost]);
  await as(db, U[0], "select set_ad($1, 'close')", [wallet]);
  assert.ok(await at(lost));
  assert.equal(await at(wallet), null); // regula e doar pentru acte
  await age(handed, 29);
  assert.deepEqual(await ids(null), [handed, open, lost, wallet].sort());
  await age(handed, 31);
  await age(lost, 31);
  assert.deepEqual(await ids(null), [open, wallet].sort());
  assert.deepEqual(await ids(U[1]), [open, wallet].sort());
  assert.deepEqual(await ids(U[0]), [handed, open, lost, wallet].sort()); // autorul le vede
  assert.equal(await share(handed), null);
  assert.ok(await share(open));
  // o modificare ulterioară nu repornește cele 30 de zile
  await as(db, U[0], "select set_ad($1, 'close')", [handed]);
  assert.ok(!(await ids(null)).includes(handed));
});

test("contul cu e-mail nefolosit 24 de luni se șterge", async () => {
  const db = await createDb(), id = (n) => `00000000-0000-4000-a000-00000000000${n}`;
  // 1 nefolosit; 2 sesiune recentă; 3 intrat recent; 4 administrator; 5 nefolosit de 23 de luni; 6 cu alerte pornite; 7 cu anunț
  for (const [n, months] of [[1, 25], [2, 25], [3, 25], [4, 25], [5, 23], [6, 25], [7, 25]])
    await db.query("insert into auth.users values ($1, false, now() - $2 * interval '1 month', now() - $2 * interval '1 month')", [id(n), months]);
  await db.query("insert into auth.sessions (user_id, updated_at, refreshed_at) values ($1, now() - interval '25 months', now() at time zone 'UTC' - interval '1 month')", [id(2)]);
  await db.query("update auth.users set last_sign_in_at = now() - interval '2 days' where id = $1", [id(3)]);
  await db.query("insert into admins values ($1)", [id(4)]);
  await db.query("insert into area_alerts values ($1, 'IS')", [id(6)]);
  await db.query("insert into push_subs values ('https://fcm.googleapis.com/y', $1, $2, $3)", [id(6), "B".repeat(87), "a".repeat(22)]);
  await as(db, id(7), "select publish_ad($1)", [found]);
  const left = async () => (await db.query("select id from auth.users order by id")).rows.map((x) => +x.id.at(-1));
  await db.query("select private.cleanup()");
  assert.deepEqual(await left(), [2, 3, 4, 5, 6, 7]);
  // ieșirea din cont șterge sesiunea, dar ultima folosire rămâne notată
  await db.query("delete from auth.sessions");
  await db.query("select private.cleanup()");
  assert.deepEqual(await left(), [2, 3, 4, 5, 6, 7]);
  await db.query("update private.account_seen set seen_at = now() - interval '25 months' where user_id = $1", [id(2)]);
  await db.query("select private.cleanup()");
  assert.deepEqual(await left(), [3, 4, 5, 6, 7]);
  await assert.rejects(as(db, id(3), "select * from private.account_seen"), /permission denied/);
});
