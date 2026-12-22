import { DEFAULT_ART } from "../art.js";
import { SECTORS, VIA, countyOf, CATEGORIES, DOCUMENT_TYPES, HANDOVER_PLACES } from "../constants.js";
import { LIVE, publishAd } from "../backend.js";
import { coordsNow, findLocality, loadCoords, loadLocalities } from "../localities.js";
import { match } from "../matching.js";
import { checkText } from "../moderation.js";
import { goTo } from "../router.js";
import { app, emptyFilters, isMine, myMatches, prepareRoutes, refresh, save } from "../state.js";
import { $, countLabel, daysAgo, escapeHtml, fold, toast } from "../utils.js";
import { HAS_POLICY } from "./privacy.js";
import { card, counties, options } from "./shared.js";

// Județ și localitate. k este "" pentru locul simplu sau plecare și "2" pentru destinație.
function localityFields(D, k, countyLabel, cityLabel) {
  const c = D["county" + k],
    city = D["city" + k] || "";
  return `<div class="g2"><label>${countyLabel}<select id="p-county${k}" data-d="county${k}">${options([["", "Alege județul"], ...counties], c)}</select></label>${
    c === "B"
      ? D.via
        ? ""
        : `<label>Sector<select id="p-city" data-d="city">${options([["", "Alege sectorul"], ...SECTORS.map((x) => [x, x.replace("București, s", "S")]), ["București", "Nu știu sectorul"]], city)}</select></label>`
      : `<label>${cityLabel}<input id="p-city${k}" data-d="city${k}" list="loc${k}" autocomplete="off" maxlength="80" placeholder="${c ? "Scrie primele litere" : "Alege întâi județul"}" value="${escapeHtml(city)}"${c ? "" : " disabled"}><datalist id="loc${k}"></datalist></label>`
  }</div>`;
}
export function renderForm() {
  const D = (app.data.draft[app.type] ??= { cat: "", date: daysAgo(0) }),
    A = D.cat === "acte",
    f = app.type === "f",
    v = (k) => escapeHtml(D[k] || "");
  D.county ||= countyOf(D.city);
  // Pe drum, Bucureștiul e un singur loc, fără sector.
  if (D.via) for (const k of ["", "2"]) if (D["county" + k] === "B") D["city" + k] = "București";
  $("#app").innerHTML =
    `<h2>${f ? "Am găsit ceva" : "Am pierdut ceva"}</h2><div class="form"><form id="fm" novalidate>
 <fieldset><legend>Ce este?</legend><div class="chips">${Object.entries(CATEGORIES)
   .map(
     ([k, n]) =>
       `<button type="button" class="chip" data-a="fcat" data-id="${k}" aria-pressed="${D.cat === k}">${n}</button>`,
   )
   .join("")}</div></fieldset>
 ${
   !D.cat
     ? ""
     : A
       ? `<div class="g2"><label>Tipul actului<select id="p-doc" data-d="doc">${options(
           DOCUMENT_TYPES.map((x) => [x, x]),
           D.doc,
         )}</select></label><label>Doar inițialele titularului<input id="p-ini" data-d="ini" maxlength="8" placeholder="ex. A. M." value="${v("ini")}"></label></div>`
       : `<label>Titlu scurt<input id="p-title" data-d="title" maxlength="70" placeholder="${f ? "ex. Portofel maro din piele" : "ex. Pisică portocalie cu zgardă"}" value="${v("title")}"></label>`
 }
 ${
   !D.cat
     ? '<p class="mut">Alege o categorie ca să continui. Câmpurile se schimbă în funcție de ea.</p>'
     : `<fieldset><legend>${f ? "Unde l-ai găsit?" : "Unde l-ai pierdut?"}</legend><div class="chips"><button type="button" class="chip" data-a="fmode" data-id="" aria-pressed="${!D.via}">Într-un loc</button><button type="button" class="chip" data-a="fmode" data-id="drum" aria-pressed="${!!D.via}">Pe drum (tren, autobuz…)</button></div></fieldset>${
         D.via
           ? `<div class="g2"><label>Cu ce ai mers<select id="p-via" data-d="via">${options(Object.entries(VIA), D.via)}</select></label><label>Număr sau firmă (opțional)<input id="p-line" data-d="line" maxlength="50" placeholder="ex. IR 1661" value="${v("line")}"></label></div>${localityFields(D, "", "Județ plecare", "Plecare din")}${localityFields(D, "2", "Județ destinație", "Până la")}`
           : `${localityFields(D, "", "Județ", "Oraș sau sat")}<label>Zonă sau loc<input id="p-area" data-d="area" maxlength="50" placeholder="ex. Piața Unirii, lângă gară, drumul spre pădure" value="${v("area")}"></label>`
       }
 <label style="max-width:240px">${f ? "Când l-ai găsit" : "Când l-ai pierdut"}<input id="p-date" data-d="date" type="date" max="${daysAgo(0)}" value="${v("date")}"></label>
 <label>${A ? "Detalii despre loc (opțional)" : "Descriere"}<textarea id="p-desc" data-d="desc" maxlength="400" placeholder="${A ? "Fără nume, CNP, adresă, serie sau număr" : "Culoare, marcă, semne. " + (f ? "Nu spune totul: păstrează un detaliu pentru verificare." : "Cu cât scrii mai multe, cu atât potrivirea e mai bună.")}">${v("desc")}</textarea></label>
 ${A ? '<p class="note"><b>Fotografia este oprită pentru acte.</b> În anunț apare un desen, ca datele de pe act să nu ajungă publice.</p>' : `<label>Fotografie (opțional)<input id="p-photo" type="file" accept="image/*"></label>${D.photo ? `<div class="act"><img src="${escapeHtml(D.photo)}" alt="Fotografia aleasă" style="max-width:180px;border-radius:8px"><button type="button" class="lnk" data-a="nophoto">Scoate fotografia</button></div>` : ""}`}
 ${f && !A ? `<div class="g2"><label>Întrebare de verificare<input id="p-q" data-d="q" maxlength="100" placeholder="ex. Ce breloc are?" value="${v("q")}"></label><label>Răspunsul corect (rămâne ascuns)<input id="p-ans" data-d="ans" maxlength="40" value="${v("ans")}"></label></div>` : ""}
 ${f && A ? `<fieldset><legend>Unde predai actul?</legend><div class="chips">${HANDOVER_PLACES.map((p) => `<button type="button" class="chip" data-a="fplace" data-id="${p}" aria-pressed="${D.place === p}">${p}</button>`).join("")}</div></fieldset><label class="ck"><input id="p-done" data-d="done" type="checkbox"${D.done ? " checked" : ""}>L-am predat deja</label><label class="ck"><input id="p-ok" data-d="ok" type="checkbox"${D.ok ? " checked" : ""}>Înțeleg că nu dau actul direct unei persoane din aplicație și îl predau în 24 de ore.</label>` : ""}
 ${HAS_POLICY ? '<p class="mut">Anunțul va fi public. Vezi <a href="#confidentialitate">Politica de confidențialitate</a>.</p>' : ""}<p class="bad" id="err" role="alert"></p><div><button class="b k">Publică anunțul</button></div>`
 }</form><aside class="side" id="side"></aside></div>`;
  renderFormAside();
  for (const k of ["", "2"]) {
    const c = D["county" + k];
    if (c && c !== "B" && $("#loc" + k))
      loadLocalities(c)
        .then((l) => {
          if (D["county" + k] === c && $("#loc" + k))
            $("#loc" + k).innerHTML = l.map((x) => `<option value="${escapeHtml(x)}">`).join("");
        })
        .catch(() => {});
  }
  // Potrivirile din dreapta formularului au nevoie de coordonate pentru trasee.
  if (!coordsNow && (D.via || app.data.ads.some((a) => a.via)))
    loadCoords()
      .then(() => $("#side") && renderFormAside())
      .catch(() => {});
}
export const draftToAd = (D) => ({
  id: "?",
  t: app.type,
  cat: D.cat,
  title: D.cat === "acte" ? D.doc || DOCUMENT_TYPES[0] : D.title || "",
  desc: D.desc || "",
  county: D.county || "",
  city: D.city || "",
  area: ((D.via ? D.line : D.area) || "").trim(),
  via: D.via || "",
  county2: D.via ? D.county2 || "" : "",
  city2: D.via ? D.city2 || "" : "",
  date: D.date || daysAgo(0),
  ini: formatInitials(D.ini || ""),
  by: "Tu",
});
export const formatInitials = (s) =>
  s
    .toUpperCase()
    .replace(/[^\p{L}]/gu, "")
    .slice(0, 4)
    .split("")
    .map((c) => c + ".")
    .join(" ");
export function renderFormAside() {
  const D = app.data.draft[app.type],
    c = draftToAd(D),
    m = D.cat
      ? app.data.ads
          .filter((a) => a.t !== app.type && !isMine(a))
          .map((a) => (app.type === "l" ? match(c, a) : match(a, c)))
          .filter(Boolean)
          .sort((a, b) => b.s - a.s)
      : [];
  const issue = D.cat ? checkText([D.title, D.desc, c.area, D.ini, D.q].join(" \n "), D.cat) : "";
  if ($("#err")) $("#err").textContent = issue;
  $("#side").innerHTML =
    (m.length
      ? `<h3>${app.type === "l" ? "Poate a fost deja găsit" : "Poate îl caută cineva"}</h3>${m
          .slice(0, 2)
          .map((x) => card(app.type === "l" ? x.f : x.l))
          .join("")}`
      : "") +
    (D.cat && D.via
      ? app.type === "l"
        ? "<h3>Întreabă și transportatorul</h3><p>Sună la gară, la autogară sau la firma de transport. Obiectele găsite ajung adesea la personal.</p>"
        : D.cat === "acte"
          ? ""
          : "<h3>Anunță și transportatorul</h3><p>Spune personalului sau firmei de transport ce ai găsit. Proprietarul poate întreba întâi acolo.</p>"
      : "") +
    (D.cat === "acte"
      ? app.type === "f"
        ? `<h3>Un act găsit se predă</h3><p>Pentru cartea de identitate, legea îți dă 24 de ore să o duci la cea mai apropiată unitate de poliție sau la evidența persoanelor. Aplicația cere același lucru pentru toate actele.</p>`
        : `<h3>Ce faci dacă ai pierdut buletinul</h3><ul><li>Anunță evidența persoanelor de la domiciliu.</li><li>Dacă a fost furat, mergi la poliție în 24 de ore.</li><li>Cere un act nou în cel mult 15 zile.</li></ul>`
      : app.type === "f"
        ? `<h3>Ce ai de făcut după</h3><p>Legea îți dă 10 zile să returnezi obiectul. Dacă nu afli cine e proprietarul, îl predai poliției din localitatea unde l-ai găsit.</p>`
        : m.length
          ? ""
          : `<h3>Cum te ajutăm</h3><p>Pe măsură ce completezi, căutăm aici printre obiectele găsite.</p>`);
}
export async function publishDraft() {
  const D = app.data.draft[app.type],
    A = D.cat === "acte",
    e =
      !A && (D.title || "").trim().length < 3
        ? "Scrie un titlu."
        : A && formatInitials(D.ini || "").length < 4
          ? "Scrie inițialele titularului, de exemplu A. M."
          : !D.county
            ? D.via
              ? "Alege județul de plecare."
              : "Alege județul."
            : D.via && !D.county2
              ? "Alege județul de destinație."
            : D.county === "B" && !D.city
              ? "Alege sectorul."
            : !D.via && !(D.area || "").trim()
              ? "Scrie zona sau locul."
              : !D.date || D.date > daysAgo(0)
                ? "Alege o dată din trecut sau ziua de azi."
                : !A && (D.desc || "").trim().length < 8
                  ? "Adaugă o descriere scurtă."
                  : app.type === "f" && !A && (!D.q || !D.ans)
                    ? "Adaugă întrebarea de verificare și răspunsul ei."
                    : A && app.type === "f" && !D.place
                      ? "Alege unde predai actul."
                      : A && app.type === "f" && !D.ok
                        ? "Bifează că vei preda actul."
                        : checkText([D.title, D.desc, draftToAd(D).area, D.q].join(" \n "), D.cat);
  if (e) {
    $("#err").textContent = e;
    $("#err").scrollIntoView({ block: "center" });
    return;
  }
  const fail = (t) => {
    $("#err").textContent = t;
    $("#err").scrollIntoView({ block: "center" });
  };
  for (const k of D.via ? ["", "2"] : [""]) {
    let place;
    try {
      place = findLocality(await loadLocalities(D["county" + k]), D["city" + k] || "");
    } catch {
      return fail("Nu am putut încărca lista localităților. Încearcă din nou.");
    }
    if (place.error) return fail((D.via ? (k ? "Destinație: " : "Plecare: ") : "") + place.error);
    D["city" + k] = place.name;
  }
  if (D.via && D.county === D.county2 && D.city === D.city2)
    return fail("Plecarea și destinația trebuie să fie diferite.");
  const [p, col] = DEFAULT_ART[D.cat],
    w = fold(D.title || ""),
    a = {
      ...draftToAd(D),
      id: "u" + Date.now(),
      pic:
        D.cat === "animale" && /pisic|motan/.test(w)
          ? "cat"
          : D.cat === "electronice" && /casti/.test(w)
            ? "phones"
            : D.cat === "portofele" && /rucsac|geant|ghiozdan/.test(w)
              ? "bag"
              : D.cat === "altele" && /umbrel/.test(w)
                ? "umb"
                : D.cat === "altele" && /ochelar/.test(w)
                  ? "gls"
                  : p,
      col,
      photo: A ? "" : D.photo || "",
      q: app.type === "f" && !A ? D.q : "",
      ans: app.type === "f" && !A ? D.ans : "",
      place: A && app.type === "f" ? D.place : "",
      done: !!D.done,
    };
  if (LIVE) {
    const b = $("#fm button.b.k");
    if (b.disabled) return;
    b.disabled = true;
    b.textContent = "Se publică…";
    try {
      a.id = await publishAd(a);
    } catch (e) {
      b.disabled = false;
      b.textContent = "Publică anunțul";
      $("#err").textContent = e.message;
      return;
    }
    await refresh().catch(() => {});
  } else {
    app.data.ads.push(a);
    await prepareRoutes();
  }
  delete app.data.draft[app.type];
  save();
  const n = myMatches().filter((m) => m.l.id === a.id || m.f.id === a.id).length;
  if (n) {
    toast("Anunț publicat. Am găsit " + countLabel(n, "potrivire", "potriviri") + ".");
    goTo("potriviri");
  } else {
    app.filters = { ...emptyFilters(), t: "m" };
    toast("Anunț publicat. Te anunțăm când apare o potrivire.");
    goTo("anunturi");
  }
}
