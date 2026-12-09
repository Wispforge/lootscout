// Deploy only: one file per quick window with the snapshots its grid reads (planGrid, js/timeline.js),
// for each game that has prices (PoE1 data/, PoE2 data/poe2/).
//   node scripts/rollup.mjs <site dir>
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { planGrid } from "../js/timeline.js";
import { GAMES } from "../js/games.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "_site");
const readJson = async p => JSON.parse(await readFile(p, "utf8"));

for (const g of Object.values(GAMES)) {
  let latest;
  try { latest = await readJson(path.join(ROOT, g.root, "latest.json")); } catch { console.log(`${g.label}: no latest.json, no rollups`); continue; }
  const dir = path.join(g.root, "history", latest.slug);
  const keys = (await readJson(path.join(ROOT, dir, "index.json"))).snapshots || [];

  for (const k of ["24h", "3d", "7d", "league"]) {
    const want = [...new Set(planGrid({ k, custom: 36 }, latest.slug, latest.t, keys, g.LEAGUE_START).pts.filter(p => p.src === "hist").map(p => p.key))];
    const snaps = [], have = [];
    for (const key of want) {
      try { snaps.push(await readJson(path.join(ROOT, dir, key + ".json"))); have.push(key); } catch { /* the page fetches it on its own */ }
    }
    const cols = [...new Set(snaps.flatMap(s => Object.keys(s.p)))].sort();
    const out = {
      keys: have, t: snaps.map(s => s.t), div: snaps.map(s => s.div), cols,
      p: cols.map(c => snaps.map(s => s.p[c]?.[0] ?? null)),
      v: cols.map(c => snaps.map(s => s.p[c]?.[1] ?? null)),
    };
    const body = JSON.stringify(out);
    await writeFile(path.join(OUT, dir, `roll-${k}.json`), body);
    console.log(`${g.label} roll-${k}: ${have.length} snapshots, ${Math.round(body.length / 1024)} KB`);
  }
}
