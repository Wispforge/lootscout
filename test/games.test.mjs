// Tests for js/games.js (league picking, PoE1 config unchanged by the move) and js/money.js. Run: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAMES, pickLeague } from "../js/games.js";
import * as config from "../js/config.js";
import { money } from "../js/money.js";
import { RECIPES2 } from "../js/recipes.js";

const L = (name, o = {}) => ({ name, url: name.toLowerCase().replace(/[^a-z0-9]+/g, ""), hardcore: false, isPrivate: false, ...o });
const pick = (g, leagues) => pickLeague(g, { economyLeagues: leagues })?.name ?? null;

test("pickLeague poe2: Standard and Hardcore only → between leagues", () => {
  assert.equal(pick("poe2", [L("Standard"), L("Hardcore", { hardcore: true })]), null);
  assert.equal(pick("poe2", []), null);
  assert.equal(pickLeague("poe2", {}), null);
});
test("pickLeague poe2: a challenge league is picked wherever it is listed", () => {
  assert.equal(pick("poe2", [L("Standard"), L("Hardcore", { hardcore: true }), L("Conquerors of Wraeclast")]), "Conquerors of Wraeclast");
  assert.equal(pick("poe2", [L("Conquerors of Wraeclast"), L("Standard")]), "Conquerors of Wraeclast");
});
test("pickLeague poe2: hardcore, private and SSF leagues are skipped", () => {
  assert.equal(pick("poe2", [L("HC Conquerors of Wraeclast", { hardcore: true }), L("Conquerors of Wraeclast")]), "Conquerors of Wraeclast");
  assert.equal(pick("poe2", [L("HC Conquerors of Wraeclast"), L("Conquerors of Wraeclast")]), "Conquerors of Wraeclast");   // HC even without the flag
  assert.equal(pick("poe2", [L("Hardcore Conquerors"), L("Conquerors of Wraeclast")]), "Conquerors of Wraeclast");
  assert.equal(pick("poe2", [L("My Event (PL123)", { isPrivate: true }), L("Standard")]), null);
  assert.equal(pick("poe2", [L("SSF Conquerors of Wraeclast"), L("Standard")]), null);
});
test("pickLeague poe1: economyLeagues[0], as before", () => {
  assert.equal(pick("poe1", [L("Covens"), L("Standard")]), "Covens");
  assert.equal(pick("poe1", [L("Standard")]), "Standard");
});

test("PoE1 config values unchanged after the move to js/games.js", () => {
  const ser = v => JSON.parse(JSON.stringify(v, (k, x) => x instanceof RegExp ? "/" + x.source + "/" + x.flags : x));
  const want = JSON.parse(readFileSync(new URL("./fixtures/poe1-config.json", import.meta.url), "utf8"));
  const got = ser({ EX: config.EX, ST: config.ST, CORE: config.CORE, LABEL: config.LABEL, LEAGUE_START: config.LEAGUE_START, FARMS: config.FARMS });
  assert.deepEqual(got, want);
  const g = GAMES.poe1;
  assert.deepEqual(ser({ EX: g.EX, ST: g.ST, CORE: g.CORE, LABEL: g.LABEL, LEAGUE_START: g.LEAGUE_START, FARMS: g.FARMS }), want);
  assert.deepEqual(g.th(171.5), { liquid: 200, listed: 10, market: 1, moverP: 2, moverV: 1000 });
  assert.equal(g.unit, "c");
  assert.equal(g.root, "data/");
});

test("PoE2 config: exalted, own data root, thresholds follow the divine", () => {
  const g = GAMES.poe2;
  assert.equal(g.unit, "ex");
  assert.equal(g.root, "data/poe2/");
  assert.deepEqual(g.tabs, ["farms", "prices", "bossev", "flips", "invest"]);
  const a = g.th(100), b = g.th(400);
  assert.equal(b.liquid / a.liquid, 4);   // 4× the exalts per divine → 4× the exalted threshold
  for (const f of g.FARMS) for (const [c] of [...f.drops, ...(f.inputs || [])]) assert.ok(g.CORE.includes(c), `${f.name}: ${c} is not a PoE2 category`);
});

test("PoE2 recipes: three of a tier make the next, nothing makes a Perfect rune or essence", () => {
  const all = Object.values(RECIPES2).flat();
  assert.deepEqual(RECIPES2.rune.slice(0, 2), [[[["Lesser Desert Rune", 3]], "Desert Rune"], [[["Desert Rune", 3]], "Greater Desert Rune"]]);
  assert.deepEqual(RECIPES2.emotion.at(-1), [[["Concentrated Liquid Suffering", 3]], "Concentrated Liquid Isolation"]);
  assert.equal(RECIPES2.rune.length, 30);   // 15 rune kinds × 2 steps (Tempered gone in 1.0)
  assert.equal(RECIPES2.essence.length, 38);
  assert.ok(!all.some(([, out]) => /^Perfect /.test(out)));
});

test("money: PoE1 chaos formatting unchanged", () => {
  const m = money("c");
  assert.equal(m.fmt(156, 171.5), "156c");
  assert.equal(m.fmt(171.5, 171.5), "1.0 div");
  assert.equal(m.fmt(400, 171.5), "2.3 div");
  assert.equal(m.fmt(0.5, 171.5), "0.50c");
  assert.equal(m.signed(-36, 171.5), "−36c");
  assert.equal(m.base(1234), "1,234c");
});
test("money: PoE2 exalted, divines from 1 div up", () => {
  const m = money("ex");
  assert.equal(m.fmt(37, 400), "37ex");
  assert.equal(m.fmt(2.5, 400), "2.5ex");
  assert.equal(m.fmt(400, 400), "1.0 div");
  assert.equal(m.fmt(5000, 400), "13 div");
  assert.equal(m.signed(12, 400), "+12ex");
  assert.equal(m.signed(-800, 400), "−2.0 div");
  assert.equal(m.name, "exalted");
});
test("money.parse: the sort parser reads c, ex, div and %", () => {
  for (const unit of ["c", "ex"]) {
    const m = money(unit);
    assert.equal(m.parse("156c", 200), 156);
    assert.equal(m.parse("37ex", 200), 37);
    assert.equal(m.parse("2.5 div", 200), 500);
    assert.equal(m.parse("+12%", 200), 12);
    assert.equal(m.parse("−5.5%", 200), -5.5);
    assert.equal(m.parse("1,234 listed", 200), 1234);
    assert.equal(m.parse("12,000ex", 200), 12000);
    assert.equal(m.parse("no number", 200), null);
  }
  // ordering: 37ex < 1.0 div (400ex) < 450ex
  const m = money("ex");
  const vals = ["1.0 div", "450ex", "37ex"].map(s => m.parse(s, 400)).sort((a, b) => a - b);
  assert.deepEqual(vals, [37, 400, 450]);
});
