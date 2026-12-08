// Research only (not run by CI): scans every item in the reduced league dumps (.cache/invest/*.json, made
// by scripts/dumps.mjs) for things that rise reliably in divines, and checks whether that reliability holds
// up on leagues the rule never saw. Output: tables on stdout, details in .cache/invest/scan.json.
//   node scripts/invest-scan.mjs
// The rules below were fixed before looking at any result (2026-12-08). Changing them after seeing the
// test leagues defeats the point of the test: if you change them, say so in docs/INVESTMENTS-RESEARCH.md.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INVEST_LEAGUES, WATCH } from "../js/investdata.js";
import { cleanItem, mergeKeys } from "./investlib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RED = path.join(ROOT, ".cache", "invest");

const TRAIN = ["Kalandra", "Sanctum", "Crucible", "Ancestor", "Affliction", "Necropolis", "Settlers"];
const TEST = ["Mercenaries", "Keepers", "Mirage", "Allflame"];
// Buy day -> sell day pairs. (7, 60) is the main one: buy in week 2, sell mid-league. (25, x) is "buy today".
const PAIRS = [[7, 60], [3, 30], [25, 60], [25, 90], [14, 90]];
const RULE = { minLeagues: 5, minHit: 0.8, minMedian: 0.2 };   // on the train leagues (5 of 7)
const FLOOR = { minBuyDiv: 0.1, minGoodShare: 0.6 };            // per item per league
const WIN = 2;                                                  // price on day d = median of d-2 .. d+2

const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };

/** Smoothed price on day d, in chaos and divines: median of the window, High/Medium days if any. */
function priceAt(L, it, d) {
  const good = [], all = [];
  for (let j = d - WIN; j <= d + WIN; j++) {
    const v = it.p[j], dv = L.div[j];
    if (v == null || dv == null) continue;
    all.push([v, v / dv]);
    if (it.q[j] === "H" || it.q[j] === "M") good.push([v, v / dv]);
  }
  const use = good.length ? good : all;
  if (!use.length) return null;
  return { c: median(use.map(x => x[0])), d: median(use.map(x => x[1])), low: !good.length };
}

/** Share of days in [a, b] with a High or Medium price. */
function goodShare(it, a, b) {
  let g = 0;
  for (let j = a; j <= b; j++) if (it.q[j] === "H" || it.q[j] === "M") g++;
  return g / (b - a + 1);
}

/** One trade (buy day b, sell day s) in one league, or null when the item fails the floors there. */
function trade(L, it, b, s) {
  if (s >= L.days - 1) return null;
  const pb = priceAt(L, it, b), ps = priceAt(L, it, s);
  if (!pb || !ps || pb.low || ps.low || pb.d < FLOOR.minBuyDiv) return null;
  const good = goodShare(it, b, s);
  if (good < FLOOR.minGoodShare) return null;
  return { rd: ps.d / pb.d - 1, rc: ps.c / pb.c - 1, buy: pb.d, good };
}

/** Day of the highest smoothed divine price (from day 3, High/Medium prices only). */
function peakDay(L, it) {
  let best = -1, day = null;
  for (let d = 3; d < L.days - 1; d++) {
    const p = priceAt(L, it, d);
    if (p && !p.low && p.d > best) { best = p.d; day = d; }
  }
  return day;
}

function stats(trades) {
  const rd = trades.map(t => t.rd), rc = trades.map(t => t.rc);
  return { n: trades.length, hit: rd.filter(x => x > 0).length / (rd.length || 1), med: median(rd), worst: Math.min(...rd), medC: median(rc), buy: median(trades.map(t => t.buy)), good: median(trades.map(t => t.good)) };
}

const pct = x => isFinite(x) ? (x >= 0 ? "+" : "") + Math.round(x * 100) + "%" : "–";
const dv = x => !isFinite(x) ? "–" : x >= 100 ? Math.round(x) + "" : x >= 1 ? x.toFixed(1) : x.toFixed(2);

async function main() {
  const L = {};
  for (const { name } of INVEST_LEAGUES) {
    const l = L[name] = JSON.parse(await readFile(path.join(RED, name + ".json"), "utf8"));
    for (const k in l.items) l.items[k] = cleanItem(l.items[k], l.div);   // bad single prices out (added after the first run)
  }
  const keys = new Set();
  for (const l of Object.values(L)) for (const k in l.items) keys.add(k);
  console.log(`${keys.size} item keys over ${Object.keys(L).length} leagues\n`);

  // Context: chaos per divine on day 7 and day 60 of each league (how fast chaos loses value).
  console.log("Chaos per Divine, day 7 -> day 60:", Object.values(L).map(l => `${l.name} ${Math.round(l.div[7])}->${Math.round(l.div[60])}`).join(", "), "\n");

  const out = { rule: RULE, floor: FLOOR, pairs: {}, watch: {} };
  for (const [b, s] of PAIRS) {
    const per = {};   // key -> {train: [...], test: [...]}
    for (const k of keys) {
      const t = { train: [], test: [] };
      for (const name of [...TRAIN, ...TEST]) {
        const it = L[name].items[k];
        const x = it && trade(L[name], it, b, s);
        if (x) (TRAIN.includes(name) ? t.train : t.test).push({ ...x, league: name });
      }
      if (t.train.length || t.test.length) per[k] = t;
    }
    const picked = Object.entries(per).filter(([, t]) => {
      if (t.train.length < RULE.minLeagues) return false;
      const st = stats(t.train);
      return st.hit >= RULE.minHit && st.med >= RULE.minMedian;
    });
    // Test: picked items on the newest leagues, against every item that passes the floors there.
    const testOf = list => list.flatMap(([, t]) => t.test);
    const pickedTest = testOf(picked), baseTest = testOf(Object.entries(per));
    const eligibleTrain = Object.values(per).filter(t => t.train.length >= RULE.minLeagues).length;
    const sp = stats(pickedTest), sb = stats(baseTest);
    console.log(`== Buy day ${b}, sell day ${s}`);
    console.log(`  rule picks ${picked.length} of ${eligibleTrain} items with ${RULE.minLeagues}+ train leagues`);
    console.log(`  test leagues: picked items ${sp.n} trades, ${pct(sp.hit)} up, median ${pct(sp.med)} div | all items ${sb.n} trades, ${pct(sb.hit)} up, median ${pct(sb.med)} div`);
    for (const name of TEST) {
      const a = stats(pickedTest.filter(t => t.league === name)), z = stats(baseTest.filter(t => t.league === name));
      console.log(`    ${name.padEnd(12)} picked ${pct(a.hit)} up, median ${pct(a.med)} | all ${pct(z.hit)} up, median ${pct(z.med)}`);
    }

    // Full-history candidates: same rule over all 11 leagues (7+ of them).
    const full = Object.entries(per).map(([k, t]) => [k, stats([...t.train, ...t.test]), stats(t.train), stats(t.test)])
      .filter(([, a]) => a.n >= 7 && a.hit >= RULE.minHit && a.med >= RULE.minMedian)
      .sort((x, y) => y[1].med * y[1].hit - x[1].med * x[1].hit);
    out.pairs[`${b}-${s}`] = {
      picked: picked.map(([k, t]) => ({ key: k, train: stats(t.train), test: stats(t.test), tests: t.test.map(x => [x.league, x.rd]) })),
      test: { picked: sp, all: sb },
      full: full.map(([k, a, tr, te]) => ({ key: k, all: a, train: tr, test: te })),
    };
    console.log(`  full-history candidates (7+ of 11 leagues, ${pct(RULE.minHit)}+ up, median ${pct(RULE.minMedian)}+): ${full.length}`);
    for (const [k, a, , te] of full.slice(0, 40))
      console.log(`    ${k.padEnd(58)} n${a.n} up ${pct(a.hit).padStart(5)} med ${pct(a.med).padStart(6)} worst ${pct(a.worst).padStart(6)} chaos ${pct(a.medC).padStart(6)} buy ${dv(a.buy).padStart(6)}d good ${pct(a.good)} | test n${te.n} up ${pct(te.hit)}`);
    console.log("");
  }

  // The watched items: every pair, plus the usual peak day.
  console.log("== Watched items");
  for (const w of WATCH) {
    const row = { peak: [], pairs: {} };
    for (const name of Object.keys(L)) {
      const it = mergeKeys(L[name], w.keys);
      if (it) { const p = peakDay(L[name], it); if (p != null) row.peak.push(p); }
    }
    const parts = [];
    for (const [b, s] of PAIRS) {
      const tr = [];
      for (const name of Object.keys(L)) {
        const it = mergeKeys(L[name], w.keys);
        const x = it && trade(L[name], it, b, s);
        if (x) tr.push({ ...x, league: name });
      }
      const st = stats(tr);
      row.pairs[`${b}-${s}`] = { ...st, trades: tr.map(x => [x.league, x.rd, x.rc]) };
      parts.push(`${b}->${s}: n${st.n} up ${pct(st.hit)} med ${pct(st.med)} worst ${pct(st.worst)} chaos ${pct(st.medC)}`);
    }
    out.watch[w.id] = row;
    console.log(`  ${w.n.padEnd(24)} peak day ${median(row.peak)} (n${row.peak.length}) | ${parts.join(" | ")}`);
  }
  await writeFile(path.join(RED, "scan.json"), JSON.stringify(out, null, 1));
}

main().catch(e => { console.error(e); process.exit(1); });
