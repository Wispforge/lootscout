// Tests for planGrid (js/timeline.js): a brand-new league must not reach back before its launch. Run: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { planGrid } from "../js/timeline.js";

const H = 36e5, now = Date.parse("2026-12-12T09:00:00Z");
const keys = n => Array.from({ length: n + 1 }, (_, i) => new Date(now - (n - i) * H).toISOString().slice(0, 13).replace("T", "/"));
const plan = (k, n, starts = {}) => planGrid({ k, custom: 36 }, "new", new Date(now).toISOString(), keys(n), starts);

test("new league: the window is cut to our own pulls, no sparkline points", () => {
  for (const k of ["24h", "7d", "league"]) {
    const g = plan(k, 14);
    assert.equal(g.W, 14);
    assert.ok(g.pts.every(p => p.src === "hist" || p.src === "now"));
  }
  assert.equal(plan("6h", 14).W, 6);
});
test("new league, very first pull: one hour window, no crash", () => {
  const g = plan("7d", 0);
  assert.equal(g.young, true);
  assert.equal(g.W, 1);
});
test("launch date set, first prices 3 hours later", () => {
  assert.equal(plan("7d", 5, { new: new Date(now - 8 * H).toISOString() }).W, 5);
});
test("older league: unchanged (the 7-day sparkline still fills in)", () => {
  assert.equal(plan("7d", 200).W, 168);
  const g = plan("7d", 20, { new: "2026-11-13T19:00:00Z" });   // our pulls began mid-league
  assert.equal(g.young, false);
  assert.equal(g.W, 168);
});
