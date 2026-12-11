import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAMES, BOSS2 } from "../js/games.js";
import { BOSSES_DATA2, SOURCES2 } from "../js/bossdata2.js";
import { WATCH2, INVEST_LEAGUES2 } from "../js/investdata2.js";

const cats = new Set([...Object.keys(GAMES.poe2.LABEL), ...BOSS2]);

test("PoE2 bosses: unique ids, known sources", () => {
  assert.equal(new Set(BOSSES_DATA2.map(b => b.id)).size, BOSSES_DATA2.length);
  for (const b of BOSSES_DATA2) for (const s of [b.src].flat()) assert.ok(SOURCES2[s], `${b.id}: source ${s}`);
});

test("PoE2 watched items: unique, valid, and all in the past-league file", () => {
  const h = JSON.parse(readFileSync(new URL("../data/poe2/invest/history.json", import.meta.url)));
  const names = INVEST_LEAGUES2.map(l => l.name);
  assert.deepEqual(Object.keys(h.div).sort(), [...names].sort());
  assert.equal(new Set(WATCH2.map(w => w.id)).size, WATCH2.length);
  for (const w of WATCH2) {
    assert.ok(["hold", "early", "sell"].includes(w.role), w.n);
    assert.ok(cats.has(w.live.split("|")[0]), w.live);
    assert.ok(Object.keys(h.items[w.id] || {}).length >= 3, `${w.n}: fewer than 3 past leagues`);
  }
});
