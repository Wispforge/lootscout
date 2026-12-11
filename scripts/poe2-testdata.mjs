// Local testing only: made-up PoE2 prices in .cache/poe2-test/ (git-ignored), never in data/poe2/.
//   GAMES=poe2 POE2_LEAGUE="Forbidden Rites" POE2_OUT=.cache/poe2-test/base node scripts/fetch.mjs   (real items and prices of an old league, once)
//   node scripts/poe2-testdata.mjs
// then, on the local server: /?game=poe2&test=<scenario>
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.cache/poe2-test");
/** hours of history before now; how strongly prices move per day; categories that "failed" this pull */
const SCENARIOS = {
  first: { hours: 0, name: "TEST first pull" },
  hours: { hours: 3, vol: .5, name: "TEST 3 hours in" },
  day1: { hours: 14, vol: .35, name: "TEST day one", failed: ["Breach"] },
  week: { hours: 24 * 9, vol: .12, name: "TEST week two", spark: true },
  ended: { hours: 24 * 9, vol: .12, name: "TEST ended", spark: true, ended: true },
};
const base = JSON.parse(await readFile(path.join(OUT, "base/latest.json"), "utf8"));
const BOSS = Object.keys(base.boss || {}); Object.assign(base.cats, base.boss);   // split again when written
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
const r4 = v => Number(v.toPrecision(4));
const H = 36e5, now = Math.floor(Date.now() / H) * H + 7 * 60e3;

for (const [k, S] of Object.entries(SCENARIOS)) {
  const dir = path.join(OUT, k), slug = "test" + k, league = S.name;
  await rm(dir, { recursive: true, force: true });
  const n = S.hours, snaps = Array.from({ length: n + 1 }, (_, i) => ({ t: new Date(now - (n - i) * H).toISOString(), game: "poe2", unit: "ex", league, div: 0, p: {} }));
  const step = (S.vol || 0) / Math.sqrt(24), cats = {};
  // exalted per divine climbs as a league ages
  const divAt = snaps.map((_, i) => r4(base.div * (1 - .45 * (1 - i / (n || 1)) * Math.min(1, n / 100))));
  for (const c in base.cats) {
    const catDrift = gauss() * step * .12;
    cats[c] = [];
    for (const it of base.cats[c]) {
      const isDiv = c === "Currency" && it.id === "divine", drift = catDrift + gauss() * step * .1;
      // walk backwards from today's price
      const ps = Array(n + 1); ps[n] = it.p;
      for (let i = n - 1; i >= 0; i--) ps[i] = ps[i + 1] / Math.exp(drift + gauss() * step * .6);
      if (isDiv) for (let i = 0; i <= n; i++) ps[i] = divAt[i];
      const stash = c === "PrecursorTablets" || BOSS.includes(c), v0 = stash ? Math.round(30 + rnd() * 900) : Math.round(base.div * Math.exp(1.5 + gauss() * 2) * Math.sqrt(Math.max(it.p, .1)) / 3);
      const late = n > 2 && rnd() < .08 ? Math.floor(rnd() * n) : 0;   // some items are first seen later
      let v = v0;
      for (let i = 0; i <= n; i++) { v = Math.max(1, Math.round(v0 * Math.exp(gauss() * .12))); if (i >= late) snaps[i].p[`${c}|${it.id}`] = [r4(ps[i]), v]; }
      const x = { ...it, p: r4(ps[n]), v };
      delete x.s;
      if (S.spark) x.s = Array.from({ length: 7 }, (_, d) => Math.round((ps[Math.max(0, n - (6 - d) * 24)] / ps[Math.max(0, n - 168)] - 1) * 1000) / 10);
      cats[c].push(x);
    }
  }
  snaps.forEach((s, i) => { s.div = divAt[i]; });
  const boss = {}; for (const c of BOSS) { boss[c] = cats[c]; delete cats[c]; }
  const keys = snaps.map(s => s.t.slice(0, 10) + "/" + s.t.slice(11, 13)), hist = path.join(dir, "history", slug);
  for (let i = 0; i <= n; i++) { await mkdir(path.join(hist, keys[i].slice(0, 10)), { recursive: true }); await writeFile(path.join(hist, keys[i] + ".json"), JSON.stringify(snaps[i])); }
  await writeFile(path.join(hist, "index.json"), JSON.stringify({ league, slug, snapshots: keys }));
  await writeFile(path.join(dir, "latest.json"), JSON.stringify({ t: snaps[n].t, game: "poe2", unit: "ex", league, slug, div: divAt[n], failed: S.failed || [], cats, boss, ...(S.ended ? { ended: true } : {}) }));
  console.log(`${k}: ${n + 1} pulls → /?game=poe2&test=${k}`);
}
console.log("none (no PoE2 league yet) → /?game=poe2&test=none");
