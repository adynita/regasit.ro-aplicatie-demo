import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COUNTIES, NEIGHBOURS } from "../src/constants.js";
import { findLocality, loadCoords, loadLocalities, placesWithin } from "../src/localities.js";
import { match, findMatches } from "../src/matching.js";
import { checkText, maskPersonalData } from "../src/moderation.js";
import { createDemoData } from "../src/demo-data.js";

const lost = {
  id: "1",
  t: "l",
  cat: "portofele",
  title: "Portofel maro",
  desc: "din piele",
  county: "IS",
  city: "Iași",
  date: "2026-12-10",
};
const found = { ...lost, id: "2", t: "f", date: "2026-12-11" };
const lostId = { ...lost, cat: "acte", title: "Pașaport", desc: "", ini: "A. M." };
const foundId = { ...lostId, id: "2", t: "f", date: "2026-12-11" };

test("anunțurile asemănătoare se potrivesc", () => {
  assert.ok(match(lost, found).s >= 60);
});

test("alt județ, altă categorie sau găsit înainte de pierdere nu se potrivesc", () => {
  assert.equal(match(lost, { ...found, county: "CJ", city: "Cluj-Napoca" }), null);
  assert.equal(match(lost, { ...found, cat: "chei" }), null);
  assert.equal(match(lost, { ...found, date: "2026-12-09" }), null);
});

test("altă localitate din județ se potrivește, cu scor mai mic", () => {
  const near = { ...found, city: "Podu Iloaiei" };
  assert.ok(match(lost, near).s < match(lost, found).s);
  assert.ok(match(lostId, { ...foundId, city: "Podu Iloaiei" }));
  assert.equal(match({ ...lost, title: "Rucsac maro", desc: "" }, near), null); // un singur cuvânt comun
});

test("județele vecine se potrivesc doar cu mai multe dovezi", () => {
  const a = { ...lost, title: "Portofel maro", desc: "din piele Tommy" };
  const b = { ...a, id: "2", t: "f", date: "2026-12-11", county: "VS", city: "Vaslui" };
  assert.equal(match(a, b).s, 70);
  assert.match(match(a, b).why.join(), /județe apropiate \(Iași \/ Vaslui\)/);
  assert.equal(match(a, { ...b, title: "Portofel", desc: "maro" }), null); // două cuvinte comune nu ajung
  assert.equal(match(a, { ...b, county: "CJ" }), null);
  assert.ok(match(lostId, { ...foundId, county: "VS", city: "Vaslui" }));
  assert.equal(match(lostId, { ...foundId, county: "VS", city: "Vaslui", ini: "B. C." }), null);
});

test("Bucureștiul se potrivește cu județele din jur", () => {
  const b = { ...lost, county: "B", city: "București", title: "Portofel maro", desc: "din piele" };
  const near = (county) => match(b, { ...b, id: "2", t: "f", date: "2026-12-11", county, city: "Ploiești" });
  for (const c of ["IF", "PH", "DB", "GR", "CL", "IL"]) assert.equal(near(c)?.s, 60, c);
  for (const c of ["BV", "AG", "TR", "CT"]) assert.equal(near(c), null, c);
  assert.match(near("PH").why.join(), /\(București \/ Ploiești, Prahova\)/);
});

test("sectoarele Bucureștiului", async () => {
  const at = (city, x) => ({ ...lost, county: "B", city, ...x });
  const f = { id: "2", t: "f", date: "2026-12-11" };
  const s = (a, b) => match(at(a), at(b, f));
  const [S3, S5] = ["București, sectorul 3", "București, sectorul 5"];
  assert.equal(s(S3, S3).s - s(S3, S5).s, 5);
  assert.match(s(S3, S5).why.join(), /sectoare diferite \(3 \/ 5\)/);
  assert.equal(s("București", S5).s, s(S5, S5).s);
  assert.match(match(at(S3), { ...at("Ploiești", f), county: "PH" }).why.join(), /București, sectorul 3 \/ Ploiești, Prahova/);
  const list = await loadLocalities("B");
  assert.equal(findLocality(list, S3).name, S3);
  assert.equal(findLocality(list, "București").name, "București");
});

test("localitățile din jur, și peste granița județului", () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8"));
  const all = read("coordonate.json");
  for (const c of Object.keys(COUNTIES))
    if (c !== "B") assert.deepEqual(read(`localitati/${c}.json`).filter((x) => !all[c][x]), [], c);
  const near = placesWithin(all, "IS", "Iași", 20);
  assert.ok(near.has("IS|Iași") && near.has("IS|Miroslava") && !near.has("IS|Pașcani"));
  assert.ok(placesWithin(all, "B", "București", 20).has("IF|Otopeni"));
  assert.ok(placesWithin(all, "IF", "Otopeni", 20).has("B|București"));
  assert.ok(placesWithin(all, "PH", "Ploiești", 50).size > placesWithin(all, "PH", "Ploiești", 10).size);
  assert.equal(placesWithin(all, "IS", "Inventat", 20), null);
});

test("anunțurile „Pe drum” se potrivesc după capete și traseu", async () => {
  const L = { ...lost, title: "Rucsac negru", desc: "", via: "tren", area: "IR 1662", county: "IS", city: "Iași", county2: "CJ", city2: "Cluj-Napoca" };
  const place = (county, city, x) => ({ ...L, id: "2", t: "f", date: "2026-12-11", via: "", area: "gară", county, city, county2: "", city2: "", ...x });
  const ride = (x) => ({ ...L, id: "2", t: "f", date: "2026-12-11", ...x });
  const far = { ...L, county: "B", city: "București" };
  assert.equal(match(far, place("BV", "Făgăraș")), null); // fără coordonate contează doar capetele
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(readFileSync(new URL("../public/coordonate.json", import.meta.url)));
  await loadCoords();
  globalThis.fetch = real;
  assert.equal(match(L, place("IS", "Iași")).s, 75);
  assert.equal(match(L, place("CJ", "Cluj-Napoca")).s, 75);
  assert.match(match(L, place("NT", "Târgu Neamț")).why.join(), /pe traseul Iași → Cluj-Napoca, la Târgu Neamț/);
  assert.match(match(far, place("BV", "Făgăraș")).why.join(), /pe traseul București → Cluj-Napoca, la Făgăraș/);
  assert.equal(match(L, place("CT", "Constanța")), null);
  assert.equal(match(L, ride({ area: "" })).s, 75);
  // sens invers, același număr de tren
  const back = match(L, ride({ county: "CJ", city: "Cluj-Napoca", county2: "IS", city2: "Iași", area: "tren 1662" }));
  assert.equal(match(L, ride({ area: "IR 1999" })).s, 75);
  assert.equal(back.s, 85);
  assert.match(back.why.join(), /același traseu.*același număr/);
  assert.equal(match(L, ride({ county: "CT", city: "Constanța", county2: "TL", city2: "Tulcea", area: "" })), null);
  // stațiile intermediare
  const via = (city, county) => ({ ...L, county: "B", city: "București", stops: [{ county, city }] });
  assert.equal(match(via("Brașov", "BV"), place("BV", "Brașov")).s, 75);
  assert.match(match(via("Brașov", "BV"), place("BV", "Brașov")).why.join(), /la o stație de pe drum \(Brașov\)/);
  assert.equal(match(far, place("OT", "Slatina")), null);
  const detour = { ...L, county: "B", city: "București", county2: "TM", city2: "Timișoara", area: "" };
  assert.equal(match(detour, place("MH", "Drobeta-Turnu Severin")), null); // linia dreaptă nu trece pe acolo
  assert.match(match({ ...detour, stops: [{ county: "DJ", city: "Craiova" }, { county: "MH", city: "Orșova" }] }, place("OT", "Slatina")).why.join(), /pe traseul București → Timișoara, la Slatina/);
  // două curse cu o stație comună, dar capete diferite
  assert.match(match(via("Brașov", "BV"), ride({ county: "MS", city: "Târgu Mureș", county2: "BV", city2: "Brașov", area: "" })).why.join(), /la o stație de pe drum/);
  // anunțul găsit e cel „pe drum”
  assert.ok(match(place("IS", "Iași", { t: "l", date: "2026-12-10" }), ride({})));
});

test("lista județelor vecine este completă și simetrică", () => {
  assert.deepEqual(Object.keys(NEIGHBOURS).sort(), Object.keys(COUNTIES).sort());
  for (const [k, v] of Object.entries(NEIGHBOURS))
    for (const n of v) assert.ok(n !== k && NEIGHBOURS[n]?.includes(k), `${k}-${n}`);
});

test("localitățile sunt recunoscute și cele cu același nume cer alegere", () => {
  const list = JSON.parse(readFileSync(new URL("../public/localitati/SV.json", import.meta.url), "utf8"));
  assert.equal(findLocality(list, "campulung  moldovenesc").name, "Câmpulung Moldovenesc");
  assert.match(findLocality(list, "Oraș inventat").error, /Nu găsesc/);
  const twin = list.find((x) => x.includes("(")).replace(/ \(.*/, "");
  assert.match(findLocality(list, twin).error, /mai multe/);
  for (const c of Object.keys(COUNTIES)) if (c !== "B") assert.ok(readFileSync(new URL(`../public/localitati/${c}.json`, import.meta.url)).length > 500);
});

test("actele se potrivesc doar cu același tip și aceleași inițiale", () => {
  assert.ok(match(lostId, foundId));
  assert.equal(match(lostId, { ...foundId, ini: "B. C." }), null);
  assert.equal(match(lostId, { ...foundId, title: "Permis de conducere" }), null);
});

test("anunțurile închise nu mai apar", () => {
  assert.equal(match(lost, { ...found, closed: true }), null);
});

test("datele demo conțin potriviri", () => {
  assert.equal(findMatches(createDemoData().ads).length, 3);
});

test("CNP-ul blochează publicarea în orice categorie", () => {
  assert.match(checkText("cnp 1900101223344", "acte"), /CNP/);
  assert.match(checkText("1 900101 223344", "chei"), /CNP/);
});

test("seria actului este blocată la Acte", () => {
  assert.match(checkText("seria XR 123456", "acte"), /seria/);
});

test("telefonul și e-mailul sunt blocate în anunțuri", () => {
  assert.ok(checkText("sunați la 0740 555 123", "chei"));
  assert.ok(checkText("ana@example.com", "chei"));
  assert.equal(checkText("Trei chei și un breloc roșu", "chei"), "");
});

test("mesajele ascund datele personale", () => {
  const text = maskPersonalData("0740 555 123, ana@example.com, 1900101223344");
  assert.equal(text, "[telefon ascuns], [e-mail ascuns], [CNP ascuns]");
});

test("cine primește notificările", async () => {
  const { forMessage, forNewAd, forReport } = await import("../supabase/functions/notify/recipients.js");
  const l = { ...lost, owner: "u1" },
    f = { ...found, owner: "u2" };
  const r = forNewAd(f, [l, { ...l, id: "9" }, { ...l, owner: "u3", county: "CT", city: "Constanța" }, { ...l, owner: "u2" }, { ...l, owner: "u4", hidden: true }], ["adm", "u2"]);
  assert.deepEqual(r.map((x) => [x.user, x.view]), [["u1", "potriviri"], ["adm", "admin"]]);
  assert.equal(r[1].body, "Portofel maro, Iași");
  assert.equal(forMessage({ sender: "u1" }, { id: "c", starter: "u1" }, f)[0].user, "u2");
  assert.equal(forMessage({ sender: "u2" }, { id: "c", starter: "u1" }, f)[0].user, "u1");
  // Mesajul despre un anunț de probă spune clar „EXEMPLU”; cel despre un anunț real rămâne neschimbat.
  const text = (ad) => forMessage({ sender: "u1" }, { id: "c", starter: "u1" }, ad).map((x) => [x.title, x.body])[0];
  assert.deepEqual(text({ ...f, demo: true }), ["EXEMPLU – Mesaj nou", `Mesaj despre un anunț de probă, nu este real: „${f.title}”.`]);
  assert.deepEqual(text({ ...f, demo: false }), ["Mesaj nou", `Ai un mesaj despre „${f.title}”.`]);
  assert.equal(forReport(f, ["adm"])[0].view, "admin");
});

test("e-mailul către administrator", async () => {
  const { adminEmail } = await import("../supabase/functions/notify/recipients.js");
  const m = adminEmail({ ...found, title: "Portofel\nmaro", ans: "secret" }, "https://exemplu.ro");
  assert.match(m.subject, /^Anunț nou \(găsit\): [^,]+, jud\. Iași$/);
  assert.match(m.text, /https:\/\/exemplu\.ro\/#admin/);
  // Copia din e-mail rămâne după ștergerea anunțului, deci nu are voie să conțină date din el.
  const act = { t: "f", id: "x1", cat: "acte", title: "Pașaport", ini: "A. M.", desc: "lângă gară", county: "IS", city: "Pașcani", area: "Peron", date: "2026-01-02" };
  for (const kind of ["ad", "edit", "report"]) {
    const e = adminEmail(act, "https://exemplu.ro", kind);
    assert.doesNotMatch(e.subject + e.text, /Pașaport|A\. M\.|gară|Pașcani|Peron|2026/);
    assert.match(e.text, /#anunt-x1/);
  }
  assert.ok(!JSON.stringify(m).includes("secret"));
  assert.match(adminEmail(found, "", "edit").subject, /^Anunț modificat \(găsit\)/);
  assert.match(adminEmail(found, "", "report").subject, /^Anunț raportat \(găsit\)/);
  assert.match(adminEmail({ ...found, hidden: true }, "", "report").subject, /^Anunț ascuns după raportări/);
});

test("e-mailul de potrivire către administrator", async () => {
  const { matchEmail } = await import("../supabase/functions/notify/recipients.js");
  const l = { t: "l", owner: "a", cat: "electronice", title: "Ceas smart Samsung", desc: "", county: "CT", city: "2 Mai", area: "plajă", date: "2026-12-22" };
  const f = { ...l, t: "f", owner: "b", title: "Ceas", q: "Ce culoare?", ans: "secret", date: "2026-12-23" };
  const m = matchEmail({ ...f, id: "f1" }, [{ ...l, id: "l1" }, { ...l, hidden: true }], "https://exemplu.ro");
  assert.match(m.subject, /^Potrivire posibilă – \d+% compatibilitate: Electronice, jud\. Constanța$/);
  assert.match(m.text, /exemplu\.ro\/#anunt-f1[^]*Se potrivește cu:[^]*exemplu\.ro\/#anunt-l1/);
  assert.doesNotMatch(m.subject + m.text, /secret|Ceas|Samsung|2 Mai|plajă|2026/);
  // Un act predat de peste 30 de zile nu mai e public, deci nu mai intră în potriviri.
  const lostAct = { t: "l", owner: "a", id: "l2", cat: "acte", title: "Pașaport", ini: "A. M.", desc: "", county: "IS", city: "Iași", area: "Centru", date: "2026-01-02" };
  const foundAct = (days) => ({ ...lostAct, t: "f", owner: "b", id: "f2", done: true, resolved_at: new Date(Date.now() - days * 864e5).toISOString() });
  assert.doesNotMatch(JSON.stringify(matchEmail(lostAct, [foundAct(29)], "")), /A\. M\.|Pașaport/);
  assert.equal(matchEmail(lostAct, [foundAct(31)], ""), null);
  assert.equal(matchEmail(f, [{ ...l, cat: "chei" }], ""), null);
});

test("alertele pe județ", async () => {
  const { forNewAd } = await import("../supabase/functions/notify/recipients.js");
  const f = { ...found, id: "x", owner: "u2" };
  const area = (user_id, county = f.county) => ({ user_id, county });
  const r = forNewAd(f, [{ ...lost, owner: "u1" }], ["adm"], [area("u1"), area("u2"), area("adm"), area("u5"), area("u6", "CT")]);
  assert.deepEqual(r.map((x) => [x.user, x.view]), [["u1", "potriviri"], ["u5", "anunt-x"], ["adm", "admin"]]);
  assert.equal(r[1].title, "Găsit în jud. Iași");
});

test("previzualizarea linkului", async () => {
  const { onRequestGet } = await import("../functions/a/[[path]].js");
  const id = "00000000-0000-4000-8000-000000000001",
    env = { REGASIT_CONFIG: '{"url":"https://db.exemplu","key":"k"}' },
    old = globalThis.fetch;
  const get = (...path) => onRequestGet({ request: new Request("https://s.ro/a/x"), params: { path }, env });
  const ad = { t: "l", title: '"><script>x', ini: "", desc: "Text", city: "Iași", via: "", date: "2026-12-22", hasPhoto: true };
  try {
    globalThis.fetch = async (u) => Response.json(u.endsWith("share_ad") ? ad : "data:image/jpeg;base64,AAEC");
    const html = await (await get(id)).text();
    assert.ok(!html.includes("<script>x"));
    assert.ok(html.includes(`content="https://s.ro/a/${id}/foto"`) && html.includes("Iași, 22.12.2026. Text"));
    const photo = await get(id, "foto");
    assert.equal(photo.headers.get("content-type"), "image/jpeg");
    assert.equal((await photo.arrayBuffer()).byteLength, 3);
    assert.equal((await get("altceva")).headers.get("location"), "https://s.ro/");
    globalThis.fetch = async () => Response.json(null);
    assert.equal((await get(id)).headers.get("location"), `https://s.ro/#anunt-${id}`);
    assert.equal((await get(id, "foto")).status, 404);
    globalThis.fetch = async () => new Response("", { status: 500 });
    assert.equal((await get(id)).status, 302);
  } finally {
    globalThis.fetch = old;
  }
});

test("politica de confidențialitate", async () => {
  globalThis.window ??= {};
  const { policyHtml } = await import("../src/views/privacy.js");
  const h = policyHtml('<b>"Op"', "contact@exemplu.ro");
  assert.ok(h.includes("&#60;b&#62;") && !h.includes('<b>"Op"'));
  assert.doesNotMatch(h, /undefined|\[|<mark|anonim/); // fără locuri de completat
  for (const x of [/24 de luni/, /30 de zile/, /cel mult un an/, /art\. 6 alin\. 1 lit\. a/, /ANSPDCP/, /Te poți opune oricând/, /Supabase[^]*Cloudflare[^]*Resend[^]*Google[^]*Netlify[^]*Anthropic/])
    assert.match(h, x);
  for (const t of ["section", "table", "tr", "ul", "li", "a", "p", "b"])
    assert.equal(h.match(new RegExp(`<${t}[ >]`, "g")).length, h.match(new RegExp(`</${t}>`, "g")).length, t);
});

test("exemplele se numără separat, iar ceasul are desenul lui", async () => {
  globalThis.window ??= {};
  const { adCount } = await import("../src/views/ads.js");
  const { artOf } = await import("../src/art.js");
  const ex = { demo: true },
    real = { demo: false };
  assert.equal(adCount([]), "0 anunțuri");
  assert.equal(adCount([ex, ex]), "2 exemple");
  assert.equal(adCount([real, ex]), "1 anunț · 1 exemplu");
  assert.equal(adCount([real, real]), "2 anunțuri");
  for (const title of ["Ceas", "ceas smart Samsung", "Ceasul bunicului", "Smartwatch"]) assert.equal(artOf({ pic: "phone", title }), "watch");
  for (const title of ["telefon Samsung S24", "Succeasă", "Tabletă"]) assert.equal(artOf({ pic: "phone", title }), "phone");
  // desenul ceasului nu ajunge niciodată în baza de date, care nu îl acceptă
  assert.doesNotMatch(readFileSync(new URL("../src/views/form.js", import.meta.url), "utf8"), /artOf|"watch"/);
});

test("robots.txt și sitemap.xml nu schimbă indexarea anunțurilor", () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  const locs = [...read("../public/sitemap.xml").matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, ["https://regasit.ro/"]);
  // Blocarea paginilor /a/ ar ascunde de Google chiar „noindex”-ul lor.
  assert.doesNotMatch(read("../public/robots.txt"), /^Disallow/m);
  assert.match(read("../functions/a/[[path]].js"), /<meta name="robots" content="noindex">/);
});
