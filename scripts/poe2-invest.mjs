// Turns .cache/poe2-hist/ (scripts/poe2-history.mjs) into data/poe2/invest/history.json for the Investments tab.
//   node scripts/poe2-invest.mjs          write the file (watched items only, js/investdata2.js)
//   node scripts/poe2-invest.mjs --scan   research: which items rose or fell in every past league
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INVEST_LEAGUES2, WATCH2 } from "../js/investdata2.js";
import { cleanItem } from "./investlib.mjs";
import { trade, median, stats, DAY } from "../js/invest.js";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), SRC = path.join(ROOT, ".cache/poe2-hist");
const r4 = v => v == null || !isFinite(v) ? null : Number(v.toPrecision(4));
const safe = s => s.replace(/[^a-z0-9-]/gi, "_"), json = async p => JSON.parse(await readFile(p, "utf8"));
/** How sure a day's price is, from the divines' worth traded that day (poe.ninja gives no rating here). */
const rate = vol => vol >= 5 ? "H" : vol >= 1 ? "M" : vol > 0 ? "L" : "-";

/** One league: {div: [exalted per divine per day], items: {"<Category>|<id>": {n, p: [exalted], q}}}. */
async function league(L) {
  const dir = path.join(SRC, safe(L.name)), files = await readdir(dir), start = Date.parse(L.start + "T00:00:00Z");
  const dayOf = t => Math.round((Date.parse(t.slice(0, 10) + "T00:00:00Z") - start) / DAY);
  const dv = await json(path.join(dir, "Currency~divine.json")), per = {};   // currency → units per divine, by day
  let days = 0;
  for (const p of dv.pairs) { per[p.id] = []; for (const h of p.history) { const d = dayOf(h.timestamp); if (d >= 0 && h.rate > 0) { per[p.id][d] = h.rate; days = Math.max(days, d + 1); } } }
  const near = (a, d) => { for (let k = 0; k <= 3; k++) for (const j of [d - k, d + k]) if (a?.[j] > 0) return a[j]; return null; };
  const div = Array.from({ length: days }, (_, d) => near(per.exalted, d));
  const out = { div: div.map(r4), items: {} };
  for (const f of files) {
    if (f[0] === "_" || f.startsWith("Unique")) continue;
    const j = await json(path.join(dir, f)), cat = f.split("~")[0], val = Array(days).fill(0), vol = Array(days).fill(0), any = Array(days).fill(null);
    for (const p of j.pairs || []) for (const h of p.history || []) {   // volume-weighted over the currencies it trades for
      const d = dayOf(h.timestamp); if (!(d >= 0 && d < days) || !(h.rate > 0)) continue;
      const u = p.id === "divine" ? 1 : near(per[p.id], d); if (!u) continue;
      const price = h.rate / u, w = h.volumePrimaryValue || 0;
      val[d] += price * w; vol[d] += w; any[d] ??= price;
    }
    const p = val.map((v, d) => { const x = vol[d] > 0 ? v / vol[d] : null; return x && div[d] ? r4(x * div[d]) : null; });
    out.items[`${cat}|${j.item.id}`] = { n: j.item.name, ...cleanItem({ p, q: vol.map(rate).join("") }, div) };
  }
  return out;
}

const H = { div: {}, items: {} }, NAME = {};
for (const L of INVEST_LEAGUES2) {
  const r = await league(L); H.div[L.name] = r.div;
  for (const k in r.items) { (H.items[k] ||= {})[L.name] = { p: r.items[k].p, q: r.items[k].q }; NAME[k] = r.items[k].n; }
  console.log(L.name, r.div.length, "days", Object.keys(r.items).length, "items; div in exalted day 3/30/60/90:", [3, 30, 60, 90].map(d => r.div[d]).join(" "));
}
if (process.argv.includes("--scan")) {
  const names = INVEST_LEAGUES2.map(l => l.name), pc = x => (x > 0 ? "+" : "") + Math.round(x * 100) + "%";
  for (const [b, s] of [[3, 30], [7, 30], [3, 60], [7, 60], [14, 60], [14, 90], [30, 60], [30, 90]]) {
    const all = Object.keys(H.items).map(k => ({ k, t: names.map(L => trade(H, k, L, b, s)).filter(Boolean) })).filter(x => x.t.length >= 3);
    const st = all.map(x => ({ ...x, st: stats(x.t) }));
    console.log(`\n== day ${b} -> ${s}: ${st.length} items in 3+ leagues; ${st.filter(x => x.st.hit === 1).length} rose in all, ${st.filter(x => x.st.hit === 0).length} fell in all; any trade up ${pc(st.flatMap(x => x.t).filter(t => t.rd > 0).length / st.flatMap(x => x.t).length)}`);
    // would the rule have worked on the league it had not seen?
    const held = [], base = [];
    for (const L of names) for (const x of all) { const t = x.t.find(t => t.league === L), o = x.t.filter(t => t.league !== L); if (!t || o.length < 2) continue; base.push(t.rd); if (o.every(t => t.rd > 0) && median(o.map(t => t.rd)) >= .2) held.push(t.rd); }
    console.log(`   unseen-league check: picks ${held.length}, up ${pc(held.filter(x => x > 0).length / held.length)}, median ${pc(median(held))} | all ${base.length}, up ${pc(base.filter(x => x > 0).length / base.length)}, median ${pc(median(base))}`);
    const row = x => `   ${NAME[x.k].padEnd(38)} ${x.k.split("|")[0].padEnd(18)} n${x.st.n} med ${pc(x.st.med).padStart(6)} worst ${pc(x.st.worst).padStart(6)} best ${pc(x.st.best).padStart(6)} buy ${x.t.map(t => t.buy.toPrecision(2)).join("/")}`;
    console.log("  UP\n" + st.filter(x => x.st.hit === 1 && x.st.med > .15).sort((a, z) => z.st.worst - a.st.worst).slice(0, 22).map(row).join("\n"));
    console.log("  DOWN\n" + st.filter(x => x.st.hit === 0).sort((a, z) => a.st.best - z.st.best).slice(0, 10).map(row).join("\n"));
  }
} else {
  const items = {}; for (const w of WATCH2) items[w.id] = H.items[w.live] || {};
  const dir = path.join(ROOT, "data/poe2/invest"); await mkdir(dir, { recursive: true });
  const s = JSON.stringify({ source: "poe.ninja", built: new Date().toISOString().slice(0, 10), note: "p: exalted price per league day (day 0 = launch date), null = not traded or dropped as a bad price. q: H 5+ divines traded that day, M 1+, L less, - none. div: exalted per Divine Orb.", div: H.div, items });
  await writeFile(path.join(dir, "history.json"), s + "\n"); console.log(`data/poe2/invest/history.json ${(s.length / 1024).toFixed(0)} KB`);
}
