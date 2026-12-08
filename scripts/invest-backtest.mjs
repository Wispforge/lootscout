// Research only: the backtest of js/invest.js on real leagues, for docs/INVESTMENTS-RESEARCH.md.
//   node scripts/invest-backtest.mjs
// 1. The approved watch list (data/invest/history.json): flattered, because the list was chosen knowing
//    all 11 leagues. 2. Honesty check: the same planner choosing from every item in the dumps worth >= 1 div
//    (.cache/invest/*.json, from scripts/dumps.mjs), which knows nothing about the later leagues.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { backtest, unitCap } from "../js/invest.js";
import { EX } from "../js/config.js";
import { WATCH, INVEST_LEAGUES } from "../js/investdata.js";
import { cleanItem } from "./investlib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const names = INVEST_LEAGUES.map(l => l.name);
const pct = x => x == null ? "–" : (x >= 0 ? "+" : "") + Math.round(x * 100) + "%";
const med = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function report(title, hist, ids, runs, show, caps, useCeil = true) {
  console.log(`\n=== ${title}`);
  for (const { budget, buy, sell } of runs) {
    const res = backtest(hist, names, ids, { budget, buy, sell, last: 8, minPrior: 3, caps, useCeil });
    const r = res.map(x => x.r);
    console.log(`budget ${budget} div, buy day ${buy} -> sell day ${sell}: median ${pct(med(r))}, worst ${pct(Math.min(...r))}, ${r.filter(x => x > 0).length} of ${r.length} leagues up (divines); chaos median ${pct(med(res.map(x => x.rc)))}`);
    for (const x of res) {
      const picks = x.plan.rows.map(p => `${p.units}x ${show(p.id)}`).join(", ") || "nothing (kept divines)";
      console.log(`   ${x.league.padEnd(12)} (${x.prior} earlier) ${pct(x.r).padStart(6)} div ${pct(x.rc).padStart(6)} chaos | spent ${Math.round(x.plan.spent)} of ${budget} | ${picks}${x.approx.length ? " | sell price from nearby days: " + x.approx.length : ""}${x.unsold.length ? " | no sell price: " + x.unsold.join(", ") : ""}`);
    }
  }
}

async function main() {
  const hist = JSON.parse(await readFile(path.join(ROOT, "data/invest/history.json"), "utf8"));
  const name = Object.fromEntries(WATCH.map(w => [w.id, w.n]));
  const runs = [
    { budget: 50, buy: 25, sell: 90 }, { budget: 300, buy: 25, sell: 90 }, { budget: 2000, buy: 25, sell: 90 },
    { budget: 300, buy: 7, sell: 60 }, { budget: 300, buy: 3, sell: 30 }, { budget: 300, buy: 25, sell: 60 },
  ];
  // This league's market size as the stand-in cap for every past league (the dumps have no volume).
  const latest = JSON.parse(await readFile(path.join(ROOT, "data/latest.json"), "utf8"));
  const extra = JSON.parse(await readFile(path.join(ROOT, "data/extra.json"), "utf8"));
  const caps = {};
  for (const w of WATCH) {
    const [c, id] = w.live.split("|"), it = (latest.cats[c] ?? extra.cats[c] ?? []).find(x => x.id === id);
    if (!it) { console.log("no live row for", w.id); continue; }
    const cap = EX.includes(c) ? unitCap({ priceC: it.p, volC: it.v }) : unitCap({ listings: it.v });
    caps[w.id] = cap;
    console.log(`cap ${w.n}: ${cap} units (${EX.includes(c) ? Math.round(it.v) + "c traded/day" : it.v + " listed"}, ${(it.p / latest.div).toFixed(2)} div each)`);
  }
  report("Approved watch list, this league's caps (flattered: list chosen knowing every league)", hist, WATCH.map(w => w.id), runs, id => name[id], caps);
  report("Approved watch list, no caps", hist, WATCH.map(w => w.id), [{ budget: 300, buy: 25, sell: 90 }], id => name[id]);
  report("Approved watch list, caps, WITHOUT the ceiling rule", hist, WATCH.map(w => w.id), [{ budget: 50, buy: 25, sell: 90 }, { budget: 300, buy: 25, sell: 90 }, { budget: 2000, buy: 25, sell: 90 }, { budget: 300, buy: 7, sell: 60 }], id => name[id], caps, false);

  // Honesty check: every item worth >= 1 div on some day, from the reduced cache.
  const all = { div: {}, items: {} };
  for (const L of names) {
    const red = JSON.parse(await readFile(path.join(ROOT, ".cache/invest", L + ".json"), "utf8"));
    all.div[L] = red.div;
    for (const [k, it] of Object.entries(red.items)) {
      if (!it.p.some((v, d) => v != null && red.div[d] && v / red.div[d] >= 1)) continue;
      (all.items[k] ??= {})[L] = cleanItem(it, red.div);
    }
  }
  const ids = Object.keys(all.items);
  console.log(`\n(${ids.length} items worth >= 1 div somewhere)`);
  report("Honesty check: planner picks from every item >= 1 div, earlier leagues only", all, ids,
    [{ budget: 300, buy: 25, sell: 90 }, { budget: 300, buy: 7, sell: 60 }, { budget: 2000, buy: 25, sell: 90 }], id => id);
}

main().catch(e => { console.error(e); process.exit(1); });
