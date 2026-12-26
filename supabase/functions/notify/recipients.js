import { CATEGORIES, COUNTIES } from "../../../src/constants.js";
import { points } from "../../../src/localities.js";
import { match } from "../../../src/matching.js";

// Cine primește notificarea și ce scrie în ea. Fără acces la rețea, ca să poată fi testat.
const placeOf = (a) =>
  points(a)
    .map((p) => p.city)
    .join(" → ");
const reportTitle = (ad) => (ad.hidden ? "Anunț ascuns după raportări" : "Anunț raportat");
const kindOf = (a) => (a.t === "l" ? "pierdut" : "găsit");
const countyLabel = (c) => (c === "B" ? "București" : "jud. " + (COUNTIES[c]?.[0] || c));
// Cu ce se mai poate potrivi un anunț. Un act predat sau recuperat iese după 30 de zile, ca în private.is_public (017).
const active = (o) =>
  !o.hidden && !o.closed && !(o.cat === "acte" && o.resolved_at && Date.now() - Date.parse(o.resolved_at) > 30 * 864e5);

// ad: anunțul nou; others: anunțurile active cu care se poate potrivi; admins: id-urile administratorilor;
// areas: cine urmărește un județ, { user_id, county }. Fiecare om primește o singură notificare.
export function forNewAd(ad, others, admins, areas = []) {
  const out = new Map();
  for (const o of others) {
    if (o.t === ad.t || o.owner === ad.owner || !active(o)) continue;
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
      title: `${ad.t === "l" ? "Pierdut" : "Găsit"} în ${countyLabel(county)}`,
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
    title: ad.demo ? "EXEMPLU – Mesaj nou" : "Mesaj nou",
    body: ad.demo ? `Mesaj despre un anunț de probă, nu este real: „${ad.title}”.` : `Ai un mesaj despre „${ad.title}”.`,
    view: "mesaje",
    tag: "mesaj-" + chat.id,
  },
];
// E-mailurile către administrator rămân în Gmail și la Resend și după ștergerea anunțului. De aceea au doar tipul,
// categoria, județul și linkul: fără titlu, inițiale, descriere sau localitate.
const brief = (a) => `${CATEGORIES[a.cat]}, ${[...new Set(points(a).map((p) => countyLabel(p.county)))].join(" → ")}`;
export const adminEmail = (ad, site, kind = "ad") => ({
  subject: `${kind === "report" ? reportTitle(ad) : kind === "edit" ? "Anunț modificat" : "Anunț nou"} (${kindOf(ad)}): ${brief(ad)}`,
  text: [
    ...(kind === "report" ? [ad.hidden ? "Anunțul nu mai apare pe site." : "Anunțul încă apare pe site.", ""] : []),
    ...(ad.hidden ? [] : [`Vezi anunțul: ${site}/#anunt-${ad.id}`]),
    `Îl poți ascunde sau șterge aici: ${site}/#admin`,
  ].join("\n"),
});
// E-mailul către administrator când un anunț nou sau modificat are potriviri. null dacă nu are.
export function matchEmail(ad, others, site) {
  const found = others
    .filter((o) => o.t !== ad.t && active(o))
    .map((o) => ({ o, m: ad.t === "l" ? match(ad, o) : match(o, ad) }))
    .filter((x) => x.m)
    .sort((a, b) => b.m.s - a.m.s);
  if (!found.length) return null;
  const line = (a) => `${a.t === "l" ? "Pierdut" : "Găsit"}: ${brief(a)}\n${site}/#anunt-${a.id}`;
  return {
    subject: `Potrivire posibilă – ${found[0].m.s}% compatibilitate: ${brief(ad)}`,
    text: [
      line(ad),
      "",
      found.length === 1 ? "Se potrivește cu:" : `Se potrivește cu ${found.length} anunțuri:`,
      ...found.slice(0, 5).flatMap(({ o, m }) => ["", `${m.s}% · ${line(o)}`]),
      "",
      "Scorul e orientativ: nu este o probabilitate și nu confirmă că e același obiect.",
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
