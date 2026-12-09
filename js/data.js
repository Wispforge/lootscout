// Loads the JSON the workflow publishes. URLs are relative to the site; each game has its own data root
// (PoE1 "data/", PoE2 "data/poe2/", see js/games.js).
import { G } from "./state.js";
const R = () => G().root;

const bust = () => "?t=" + Date.now();
async function getJson(url, fresh) {
  const res = await fetch(url + (fresh ? bust() : ""), { cache: fresh ? "no-store" : "default" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/** latest.json: farm categories only (CORE). */
export async function loadLatest(fresh = false) {
  const raw = await getJson(R() + "latest.json", fresh);
  for (const c in raw.cats) if (!G().CORE.includes(c)) delete raw.cats[c];
  return raw;
}

/** extra.json: gems, uniques, base types… for future tabs. Several MB, so load only when a tab needs it. */
let extraPromise = null;
export function loadExtra(fresh = false) {
  if (fresh || !extraPromise) extraPromise = getJson("data/extra.json", fresh).catch(e => { extraPromise = null; throw e; });
  return extraPromise;
}

export async function loadIndex(slug, fresh = false) {
  try { return await getJson(`${R()}history/${slug}/index.json`, fresh); } catch { return { snapshots: [] }; }
}

/** key = "YYYY-MM-DD/HH". Snapshots never change once written, so normal caching is fine. */
const snapCache = new Map();
export function loadSnapshot(slug, key) {
  const k = R() + "history/" + slug + "/" + key;
  if (!snapCache.has(k)) snapCache.set(k, getJson(`${k}.json`).catch(e => { snapCache.delete(k); throw e; }));
  return snapCache.get(k);
}

/** One file holding every snapshot a quick window needs (built at deploy by scripts/rollup.mjs):
 *  {keys, t, div, cols, p: [per col: price per key], v: [per col: volume per key]}. Its snapshots go
 *  into the same cache loadSnapshot reads, so the window then needs no single-file downloads. */
const rollCache = new Map();
export function loadRollup(slug, k) {
  if (!["24h", "3d", "7d", "league"].includes(k)) return Promise.resolve();
  const dir = R() + "history/" + slug + "/", id = dir + k;
  if (!rollCache.has(id)) rollCache.set(id, getJson(`${dir}roll-${k}.json`).then(r => {
    r.keys.forEach((key, j) => {
      const p = {};
      r.cols.forEach((c, i) => { if (r.p[i][j] != null) p[c] = [r.p[i][j], r.v[i][j]]; });
      const ck = dir + key;
      if (!snapCache.has(ck)) snapCache.set(ck, Promise.resolve({ t: r.t[j], div: r.div[j], p }));
    });
  }).catch(() => {}));
  return rollCache.get(id);
}

export const keyTime = key => Date.parse(key.replace("/", "T") + ":00:00Z");

/** Pick one snapshot per look-back (1 h … 7 d), nearest to that time, skipping the current one. */
export function compareChoices(index, nowIso) {
  const now = Date.parse(nowIso), keys = index.snapshots || [], out = [];
  for (const hours of [1, 3, 6, 12, 24, 48, 72, 120, 168]) {
    const target = now - hours * 36e5;
    let best = null, bestD = Infinity;
    for (const k of keys) { const d = Math.abs(keyTime(k) - target); if (d < bestD) { best = k; bestD = d; } }
    if (!best || bestD > Math.max(36e5, hours * 36e5 * .25)) continue;
    if (now - keyTime(best) < 30 * 60e3) continue;
    if (!out.some(o => o.key === best)) out.push({ key: best, hours });
  }
  return out;
}
