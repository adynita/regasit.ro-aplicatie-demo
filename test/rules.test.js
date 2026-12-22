import { test } from "node:test";
import assert from "node:assert/strict";
import { match, findMatches } from "../src/matching.js";
import { checkText, maskPersonalData } from "../src/moderation.js";
import { createDemoData } from "../src/demo-data.js";

const lost = {
  id: "1",
  t: "l",
  cat: "portofele",
  title: "Portofel maro",
  desc: "din piele",
  city: "Iași",
  date: "2026-12-10",
};
const found = { ...lost, id: "2", t: "f", date: "2026-12-11" };
const lostId = { ...lost, cat: "acte", title: "Pașaport", desc: "", ini: "A. M." };
const foundId = { ...lostId, id: "2", t: "f", date: "2026-12-11" };

test("anunțurile asemănătoare se potrivesc", () => {
  assert.ok(match(lost, found).s >= 60);
});

test("alt oraș, altă categorie sau găsit înainte de pierdere nu se potrivesc", () => {
  assert.equal(match(lost, { ...found, city: "Cluj-Napoca" }), null);
  assert.equal(match(lost, { ...found, cat: "chei" }), null);
  assert.equal(match(lost, { ...found, date: "2026-12-09" }), null);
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
