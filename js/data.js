// Loading the JSON the GitHub Action commits. All URLs are relative to the site.
import { CORE } from "./config.js";

const bust = () => "?t=" + Date.now();
async function getJson(url, fresh) {
  const res = await fetch(url + (fresh ? bust() : ""), { cache: fresh ? "no-store" : "default" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/** latest.json: farm categories only (CORE). */
export async function loadLatest(fresh = false) {
  const raw = await getJson("data/latest.json", fresh);
  for (const c in raw.cats) if (!CORE.includes(c)) delete raw.cats[c];
  return raw;
}

/** extra.json: gems, uniques, base types… for future tabs. Several MB, so load only when a tab needs it. */
let extraPromise = null;
export function loadExtra(fresh = false) {
  if (fresh || !extraPromise) extraPromise = getJson("data/extra.json", fresh).catch(e => { extraPromise = null; throw e; });
  return extraPromise;
}

export async function loadIndex(slug, fresh = false) {
  try { return await getJson(`data/history/${slug}/index.json`, fresh); } catch { return { snapshots: [] }; }
}

/** key = "YYYY-MM-DD/HH". Snapshots never change once written, so normal caching is fine. */
const snapCache = new Map();
export function loadSnapshot(slug, key) {
  const k = slug + "/" + key;
  if (!snapCache.has(k)) snapCache.set(k, getJson(`data/history/${k}.json`).catch(e => { snapCache.delete(k); throw e; }));
  return snapCache.get(k);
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
