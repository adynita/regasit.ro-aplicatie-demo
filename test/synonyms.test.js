import assert from "node:assert/strict";
import test from "node:test";
import { match } from "../src/matching.js";
import { SYNONYMS } from "../src/synonyms.js";

const ad = (t, cat, title, more = {}) => ({ id: t + title, t, cat, title, desc: "", county: "IS", city: "Iași", date: "2026-12-10", ...more });
const pair = (cat, a, b, more = {}) => match(ad("l", cat, a), ad("f", cat, b, more));

test("sinonimele se potrivesc în categoria lor", () => {
  for (const [cat, a, b] of [
    ["electronice", "Ceas negru", "Smartwatch"],
    ["electronice", "Telefon Samsung", "Smartphone"],
    ["electronice", "Smartphone", "Telefonul"],
    ["portofele", "Rucsac școlar", "Ghiozdan"],
    ["portofele", "Portofel maro", "Portmoneu"],
    ["animale", "Cățel alb", "Câine"],
  ])
    assert.equal(pair(cat, a, b)?.s, 65, `${a} / ${b}`);
  assert.match(pair("electronice", "Ceas", "Smartwatch").why.join(), /cuvinte comune: ceas = smartwatch/);
});

test("un sinonim contează o singură dată, cu ponderea obișnuită", () => {
  assert.equal(pair("electronice", "Ceas smartwatch", "Smartwatch ceas").s, 65);
  assert.equal(pair("electronice", "Ceas Samsung", "Smartwatch Samsung").s, 75);
});

test("cuvintele care doar încep la fel nu mai trec drept același lucru", () => {
  assert.equal(pair("electronice", "Smartphone", "Smartwatch"), null);
});

test("categorii incompatibile", () => {
  assert.equal(match(ad("l", "electronice", "Ceas"), ad("f", "altele", "Smartwatch")), null);
  assert.equal(match(ad("l", "portofele", "Rucsac"), ad("f", "altele", "Ghiozdan")), null);
  assert.equal(match(ad("l", "animale", "Câine"), ad("f", "altele", "Cățel")), null);
  // Grupul de la „electronice” nu se aplică la animale.
  assert.equal(pair("animale", "Telefon", "Smartphone"), null);
  assert.ok(!("acte" in SYNONYMS));
});

test("localități diferite", () => {
  const at = (county, city) => pair("electronice", "Ceas Samsung", "Smartwatch Samsung", { county, city })?.s;
  assert.equal(at("IS", "Iași"), 75);
  assert.equal(at("IS", "Pașcani"), 60);
  assert.equal(at("VS", "Vaslui"), undefined); // 40 + 15 + 20 - 25 = 50
  assert.equal(at("CJ", "Cluj-Napoca"), undefined);
});

test("intervale de timp", () => {
  const on = (date) => pair("electronice", "Ceas Samsung", "Smartwatch Samsung", { date })?.s;
  assert.equal(on("2026-12-10"), 75);
  assert.equal(on("2026-12-17"), 75);
  assert.equal(on("2026-12-18"), 68);
  assert.equal(on("2027-01-09"), 68);
  assert.equal(on("2027-01-10"), 60);
  assert.equal(on("2026-12-09"), undefined);
});

test("fiecare formă din dicționar e destul de lungă și într-un singur grup pe categorie", () => {
  for (const [cat, groups] of Object.entries(SYNONYMS)) {
    const words = groups.flatMap((g) => g.split(" "));
    assert.ok(words.every((w) => w.length >= 4), cat);
    assert.equal(new Set(words).size, words.length, cat);
  }
});
