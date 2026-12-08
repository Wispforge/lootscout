// Tests for js/invest.js on small made-up leagues whose answers are worked out by hand in the comments.
// Run: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { leagueDay, sellPrice, ceiling, priceOn, trade, stats, quantile, band, standing, plan, outcome, unitCap, backtest, summary, peakDay } from "../js/invest.js";

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg ?? ""} expected ${b}, got ${a}`);
const H = n => "H".repeat(n);
/** hist from {League: {div: [...], items: {id: [chaos...]}}}, every price rated High unless q is given. */
function mk(spec) {
  const hist = { div: {}, items: {} };
  for (const [L, { div, items, q = {} }] of Object.entries(spec)) {
    hist.div[L] = div;
    for (const [id, p] of Object.entries(items)) (hist.items[id] ??= {})[L] = { p, q: q[id] ?? H(p.length) };
  }
  return hist;
}
const flat = (n, v) => Array(n).fill(v);

test("leagueDay: day 0 is the launch date (UTC), whatever the launch hour", () => {
  const start = "2026-11-13T19:00:00Z";
  assert.equal(leagueDay("2026-11-13T20:00:00Z", start), 0);
  assert.equal(leagueDay("2026-11-14T00:30:00Z", start), 1);   // next UTC date, only 5.5 h after launch
  assert.equal(leagueDay("2026-12-08T18:00:00Z", start), 25);
});

test("priceOn: median of the window, Low-rated days left out", () => {
  // chaos 10 20 999 40 50, the 999 rated Low; divine = 10c every day
  const hist = mk({ A: { div: flat(5, 10), items: { x: [10, 20, 999, 40, 50] }, q: { x: "HHLHH" } } });
  const p = priceOn(hist, "x", "A", 2, { win: 2 });
  near(p.c, 30, "median of 10,20,40,50");
  near(p.d, 3);
  near(priceOn(hist, "x", "A", 0, { win: 2 }).c, 15, "window clipped at day 0: 10, 20");
  assert.equal(priceOn(hist, "x", "A", 2, { win: 0 }), null, "day 2 alone is Low");
  assert.equal(priceOn(hist, "x", "B", 2), null, "league without the item");
  assert.deepEqual(priceOn(hist, "x", "A", 2, { win: 0, low: true }), { c: 999, d: 99.9, low: true }, "o.low: a Low price when nothing better");
});

test("sellPrice: the surrounding week when the day has nothing, never a Low price", () => {
  // priced only on day 0 (High) and day 9 (Low); day 5 has nothing within 2 days
  const p = Array(10).fill(null); p[0] = 10; p[9] = 40;
  const hist = mk({ A: { div: flat(10, 10), items: { x: p }, q: { x: "H--------L" } } });
  assert.equal(priceOn(hist, "x", "A", 5), null);
  const s = sellPrice(hist, "x", "A", 5);
  near(s.c, 10, "days 0..12 within a week: the High day 0 wins over the Low day 9");
  assert.equal(sellPrice(hist, "x", "A", 9), null, "days 2..16: only the Low day 9, not used");
});

test("trade: return in divines vs in chaos", () => {
  // the item doubles in chaos, but so does the divine: +0% in divines, +100% in chaos
  const hist = mk({ A: { div: [100, 100, 200, 200], items: { x: [50, 50, 100, 100] } } });
  const t = trade(hist, "x", "A", 0, 3, { win: 0 });
  near(t.rd, 0); near(t.rc, 1); near(t.buy, 0.5); near(t.sell, 0.5);
});

test("trade: floors (too cheap, too rarely priced, league too short)", () => {
  const hist = mk({
    A: { div: flat(6, 100), items: { cheap: flat(6, 5), gappy: [50, null, null, null, null, 60] }, q: { gappy: "H----H" } },
  });
  assert.equal(trade(hist, "cheap", "A", 0, 5, { win: 0 }), null, "0.05 div < 0.1");
  assert.equal(trade(hist, "gappy", "A", 0, 5, { win: 0 }), null, "2 of 6 days priced < 60%");
  assert.ok(trade(hist, "gappy", "A", 0, 5, { win: 0, minGood: 0.3 }), "passes with a lower floor");
  assert.equal(trade(hist, "cheap", "A", 0, 6, { win: 0, minBuyDiv: 0 }), null, "sell day past the end");
});

test("stats and quantile", () => {
  const s = stats([-0.2, 0.1, 0.5, 1].map(rd => ({ rd, rc: rd * 2 })));
  assert.equal(s.n, 4); near(s.hit, 0.75); near(s.med, 0.3); near(s.worst, -0.2); near(s.best, 1);
  near(s.low, 0.025, "lower quartile: -0.2 + 0.75 x (0.1 - -0.2)");
  near(s.medC, 0.6);
  assert.equal(quantile([], 0.5), null);
  assert.equal(stats([]).hit, null);
});

test("band: absolute and relative to an anchor day", () => {
  // three leagues, divine = 1c, prices d+1, 2(d+1), 3(d+1)
  const n = 6, lin = k => Array.from({ length: n }, (_, d) => k * (d + 1));
  const hist = mk({ A: { div: flat(n, 1), items: { x: lin(1) } }, B: { div: flat(n, 1), items: { x: lin(2) } }, C: { div: flat(n, 1), items: { x: lin(3) } } });
  const abs = band(hist, "x", ["A", "B", "C"], { mode: "abs" }, { win: 0 });
  assert.deepEqual(abs[0], { d: 0, min: 1, med: 2, max: 3, n: 3 });
  const rel = band(hist, "x", ["A", "B", "C"], { mode: "rel", anchor: 0 }, { win: 0 });
  assert.deepEqual(rel[4], { d: 4, min: 5, med: 5, max: 5, n: 3 }, "same shape: all x5 by day 4");
  assert.equal(band(hist, "x", ["A", "B"], {}, { win: 0 })[0], null, "under 3 leagues: no band");
});

test("standing: now against the usual price that day", () => {
  const hist = mk({ A: { div: flat(3, 1), items: { x: [1, 2, 3] } }, B: { div: flat(3, 1), items: { x: [1, 2, 6] } }, C: { div: flat(3, 1), items: { x: [1, 2, 9] } } });
  const s = standing(hist, "x", ["A", "B", "C"], 2, 4.5, { win: 0 });
  near(s.usual, 6); near(s.diff, -0.25, "4.5 is 25% under 6"); near(s.below, 1 / 3, "only A (3) was cheaper");
});

test("peakDay and summary", () => {
  // peak on day 4 in A, day 6 in B (days 0-2 ignored even when higher)
  const hist = mk({
    A: { div: flat(8, 1), items: { x: [9, 1, 1, 2, 5, 3, 2, 1] } },
    B: { div: flat(8, 1), items: { x: [9, 1, 1, 2, 3, 4, 6, 1] } },
  });
  assert.equal(peakDay(hist, "x", "A", { win: 0 }), 4);
  assert.equal(peakDay(hist, "x", "B", { win: 0 }), 6);
  const s = summary(hist, "x", ["A", "B"], 3, 5, { win: 0, minBuyDiv: 0 });
  assert.equal(s.n, 2); near(s.med, 0.75, "A 2->3 +50%, B 2->4 +100%"); assert.equal(s.peak, 5);
});

test("unitCap: share of daily volume or of listings", () => {
  assert.equal(unitCap({ priceC: 100, volC: 10000 }), 5, "5% of 10,000c = 500c = 5 units");
  assert.equal(unitCap({ listings: 25 }), 2, "10% of 25 listings, rounded down");
  assert.equal(unitCap({}), null);
});

const st = (low, med = low, n = 5) => ({ n, low, med, trades: [] });

test("plan: rules, whole units, 40% cap, evening out the spend", () => {
  const items = [
    { id: "a", price: 1, cap: null, st: st(0.5) },
    { id: "b", price: 2, cap: null, st: st(0.3) },
    { id: "c", price: 3, cap: null, st: st(-0.1) },   // loses in a bad league
    { id: "d", price: 5, cap: null, st: st(0.9) },    // one unit > 40% of 10
    { id: "e", price: 1, cap: null, st: st(0.9, 0.9, 2) },   // 2 leagues only
    { id: "f", price: 1, cap: 0, st: st(0.4) },       // market too thin
  ];
  const r = plan({ budget: 10, items });
  // a1 (1), b1 (2), a2 (2), a3 (tie at 2: a better), b2 (4), a4 (4); then both at 40% = 4. Left 2.
  assert.deepEqual(r.rows.map(x => [x.id, x.units, x.cost]), [["a", 4, 4], ["b", 2, 4]]);
  near(r.left, 2); near(r.spent, 8);
  assert.deepEqual(Object.fromEntries(r.skipped.map(s => [s.id, s.why])), { c: "weak", d: "dear", e: "few", f: "thin" });
});

test("ceiling and the 'high' rule", () => {
  // day-2 prices 3, 6, 9, 4 div in leagues A..D: the last 2 leagues' highest is 9
  const hist = mk({ A: { div: flat(3, 1), items: { x: [1, 2, 3] } }, B: { div: flat(3, 1), items: { x: [1, 2, 6] } }, C: { div: flat(3, 1), items: { x: [1, 2, 9] } }, D: { div: flat(3, 1), items: { x: [1, 2, 4] } } });
  assert.equal(ceiling(hist, "x", ["A", "B", "C", "D"], 2, { win: 0, recent: 2 }), 9);
  assert.equal(ceiling(hist, "x", ["A", "B", "C", "D"], 2, { win: 0, recent: 1 }), 4);
  const r = plan({ budget: 100, items: [{ id: "x", price: 9, cap: null, ceil: 9, st: st(0.5) }, { id: "y", price: 8.9, cap: null, ceil: 9, st: st(0.5) }] });
  assert.deepEqual(r.skipped.map(s => [s.id, s.why]), [["x", "high"]]);
  assert.deepEqual(r.rows.map(x => x.id), ["y"]);
});

test("plan: caps and maxItems", () => {
  const items = [{ id: "a", price: 1, cap: 2, st: st(0.5) }, { id: "b", price: 2, cap: null, st: st(0.3) }];
  const r = plan({ budget: 10, items });
  assert.deepEqual(r.rows.map(x => [x.id, x.units]), [["a", 2], ["b", 2]], "a stops at its cap");
  near(r.left, 4);
  const one = plan({ budget: 10, items }, { maxItems: 1 });
  // a alone stops at its cap (2 units): stuck, so b joins and fills to 40% (2 units); 4 left, nothing else
  assert.deepEqual(one.rows.map(x => [x.id, x.units]), [["a", 2], ["b", 2]]);
  const capped = plan({ budget: 10, items: [{ id: "a", price: 1, cap: null, st: st(0.5) }, { id: "b", price: 2, cap: null, st: st(0.3) }, { id: "c", price: 1, cap: null, st: st(0.1) }] }, { maxItems: 2 });
  assert.deepEqual(capped.rows.map(x => [x.id, x.units]), [["a", 4], ["b", 2], ["c", 2]], "c joins for the last 2");
  const roomy = plan({ budget: 10, items: [{ id: "a", price: 1, cap: null, st: st(0.5) }, { id: "b", price: 1, cap: null, st: st(0.3) }, { id: "c", price: 1, cap: null, st: st(0.1) }] }, { maxItems: 2, maxShare: 0.5 });
  assert.deepEqual(roomy.rows.map(x => [x.id, x.units]), [["a", 5], ["b", 5]]);
  assert.deepEqual(roomy.skipped.map(s => [s.id, s.why]), [["c", "more"]], "not needed: a and b took it all");
});

test("outcome: per league, missing item at its own median, cash at 0%", () => {
  const rows = [
    { id: "a", cost: 4, st: { med: 0.5, trades: [{ league: "A", rd: 1 }, { league: "B", rd: 0 }] } },
    { id: "b", cost: 4, st: { med: 0.25, trades: [{ league: "A", rd: -0.5 }] } },
  ];
  const o = outcome(rows, 10);
  // A: 10 + 4x1 + 4x-0.5 = 12 -> +20%. B: 10 + 0 + 4x0.25 (b's median) = 11 -> +10%, partial.
  assert.deepEqual(o.perLeague.map(x => [x.league, Math.round(x.r * 100), x.partial]), [["A", 20, false], ["B", 10, true]]);
  near(o.med, 0.15); near(o.worst, 0.1); near(o.hit, 1);
});

test("backtest: plans with earlier leagues only, trades the next one", () => {
  // x: 1 div on day 1, 1.5 div on day 3 in every league. In D the divine doubles in chaos meanwhile.
  const L = { div: flat(5, 100), items: { x: [100, 100, 120, 150, 150] } };
  const D = { div: [100, 100, 150, 200, 200], items: { x: [100, 100, 180, 300, 300] } };
  const hist = mk({ A: L, B: L, C: L, D });
  const res = backtest(hist, ["A", "B", "C", "D"], ["x"], { budget: 10, buy: 1, sell: 3, last: 8, minPrior: 3 }, { win: 0 });
  assert.equal(res.length, 1, "only D has 3 earlier leagues");
  const d = res[0];
  assert.equal(d.league, "D"); assert.equal(d.prior, 3);
  // 40% cap: 4 units at 1 div, 6 div left. Sold at 1.5 div: 6 + 6 = 12 -> +20% in divines.
  assert.deepEqual(d.plan.rows.map(r => [r.id, r.units]), [["x", 4]]);
  near(d.r, 0.2);
  near(d.rc, 1.4, "12 div x 200c = 2,400c against 10 div x 100c = 1,000c");
  assert.deepEqual(d.unsold, []);
  // a cap of 2 units (standing in for the market's size): 2 bought, 8 left, sold at 1.5: 8 + 3 = 11 -> +10%
  const capped = backtest(hist, ["A", "B", "C", "D"], ["x"], { budget: 10, buy: 1, sell: 3, caps: { x: 2 } }, { win: 0 })[0];
  assert.equal(capped.plan.rows[0].units, 2); near(capped.r, 0.1);
});
