import { COUNTIES } from "../../../src/constants.js";
import { points } from "../../../src/localities.js";
import { match } from "../../../src/matching.js";

// Cine primește notificarea și ce scrie în ea. Fără acces la rețea, ca să poată fi testat.
const placeOf = (a) =>
  points(a)
    .map((p) => p.city)
    .join(" → ");
const reportTitle = (ad) => (ad.hidden ? "Anunț ascuns după raportări" : "Anunț raportat");
const kindOf = (a) => (a.t === "l" ? "pierdut" : "găsit");

// ad: anunțul nou; others: anunțurile active cu care se poate potrivi; admins: id-urile administratorilor;
// areas: cine urmărește un județ, { user_id, county }. Fiecare om primește o singură notificare.
export function forNewAd(ad, others, admins, areas = []) {
  const out = new Map();
  for (const o of others) {
    if (o.t === ad.t || o.owner === ad.owner || o.hidden || o.closed) continue;
    const m = ad.t === "l" ? match(ad, o) : match(o, ad);
    if (m && !out.has(o.owner))
      out.set(o.owner, {
        user: o.owner,
        title: "O potrivire nouă",
        body: `Cineva a publicat un anunț asemănător cu al tău: „${o.title}”.`,
        view: "potriviri",
        tag: "potrivire",
      });
  }
  for (const { user_id: user, county } of areas) {
    if (user === ad.owner || out.has(user) || admins.includes(user) || !points(ad).some((p) => p.county === county)) continue;
    out.set(user, {
      user,
      title: `${ad.t === "l" ? "Pierdut" : "Găsit"} în ${county === "B" ? "București" : "jud. " + (COUNTIES[county]?.[0] || county)}`,
      body: `${ad.title}, ${placeOf(ad)}`,
      view: "anunt-" + ad.id,
      tag: "zona-" + ad.id,
    });
  }
  return [
    ...out.values(),
    ...admins
      .filter((u) => u !== ad.owner)
      .map((user) => ({
        user,
        title: `Anunț nou (${kindOf(ad)})`,
        body: `${ad.title}, ${placeOf(ad)}`,
        view: "admin",
        tag: "anunt-" + ad.id,
      })),
  ];
}
export const forMessage = (msg, chat, ad) => [
  {
    user: msg.sender === chat.starter ? ad.owner : chat.starter,
    title: "Mesaj nou",
    body: `Ai un mesaj despre „${ad.title}”.`,
    view: "mesaje",
    tag: "mesaj-" + chat.id,
  },
];
// E-mailul către administrator la un anunț nou, modificat sau raportat: doar text, fără fotografie și fără răspunsul de verificare.
export const adminEmail = (ad, site, kind = "ad") => ({
  subject: `${kind === "report" ? reportTitle(ad) : kind === "edit" ? "Anunț modificat" : "Anunț nou"} (${kindOf(ad)}): ${ad.title}, ${placeOf(ad)}`.replace(/\s+/g, " ").slice(0, 200),
  text: [
    `${ad.title}${ad.ini ? ` (${ad.ini})` : ""}, ${kindOf(ad)}`,
    `Loc: ${[placeOf(ad), ad.area].filter(Boolean).join(", ")}`,
    `Data: ${ad.date.split("-").reverse().join(".")}`,
    ...(ad.desc ? ["", ad.desc] : []),
    "",
    ...(kind === "report" ? [ad.hidden ? "Anunțul nu mai apare pe site." : "Anunțul încă apare pe site.", ""] : []),
    ...(kind === "edit" ? ["Mai sus e anunțul după modificare. Fotografia o vezi în Admin.", ""] : []),
    `Îl poți ascunde sau șterge aici: ${site}/#admin`,
  ].join("\n"),
});
// E-mailul către administrator când un anunț nou sau modificat are potriviri. null dacă nu are.
export function matchEmail(ad, others, site) {
  const found = others
    .filter((o) => o.t !== ad.t && !o.hidden && !o.closed)
    .map((o) => ({ o, m: ad.t === "l" ? match(ad, o) : match(o, ad) }))
    .filter((x) => x.m)
    .sort((a, b) => b.m.s - a.m.s);
  if (!found.length) return null;
  const line = (a) => `${a.t === "l" ? "Pierdut" : "Găsit"}: ${a.title}${a.ini ? ` (${a.ini})` : ""}, ${placeOf(a)}, ${a.date.split("-").reverse().join(".")}`;
  return {
    subject: `Potrivire posibilă – ${found[0].m.s}% compatibilitate: ${ad.title} și ${found[0].o.title}`.replace(/\s+/g, " ").slice(0, 200),
    text: [
      line(ad),
      "",
      found.length === 1 ? "Se potrivește cu:" : `Se potrivește cu ${found.length} anunțuri:`,
      ...found.slice(0, 5).flatMap(({ o, m }) => ["", `${m.s}% · ${line(o)}`, m.why.join(" · "), ...(o.owner === ad.owner ? ["Ambele anunțuri sunt ale aceluiași utilizator."] : [])]),
      "",
      "Scorul e orientativ: nu este o probabilitate și nu confirmă că e același obiect.",
      `Vezi anunțurile aici: ${site}/#admin`,
    ].join("\n"),
  };
}
export const forReport = (ad, admins) =>
  admins.map((user) => ({
    user,
    title: reportTitle(ad),
    body: `${ad.title}, ${placeOf(ad)}`,
    view: "admin",
    tag: "raport-" + ad.id,
  }));
