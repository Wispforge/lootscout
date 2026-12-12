// Time windows: a grid of at most ~50 points, each read from that hour's snapshot, or from
// poe.ninja's 7-day sparkline where history doesn't reach. See CLAUDE.md "Time windows".
import { state, G } from "./state.js";
import { loadSnapshot, loadRollup, keyTime } from "./data.js";
import { LEAGUE_START } from "./config.js";

export const WINDOWS = [
  { k: "6h", h: 6, label: "6 hours" }, { k: "12h", h: 12, label: "12 hours" }, { k: "24h", h: 24, label: "24 hours" },
  { k: "48h", h: 48, label: "48 hours" }, { k: "3d", h: 72, label: "3 days" }, { k: "80h", h: 80, label: "80 hours" }, { k: "7d", h: 168, label: "7 days" },
  { k: "league", label: "Since league start" }, { k: "custom", label: "Custom…" },
];
const SPARK_REACH = 168;   // poe.ninja's sparkline: 7 daily points
const MAX_POINTS = 48;     // grid resolution cap → at most ~50 snapshot downloads per window
const H = 36e5;
const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

/** 6 → "6h", 72 → "3d", 80 → "80h", 200 → "8.3d" */
export const fmtH = h => h < 48 ? h + "h" : h % 24 === 0 ? h / 24 + "d" : h < 96 ? h + "h" : +(h / 24).toFixed(1) + "d";
export const longH = h => h < 48 ? h + (h === 1 ? " hour" : " hours") : h % 24 === 0 ? h / 24 + " days" : h < 96 ? h + " hours" : +(h / 24).toFixed(1) + " days";
export const agoText = a => a === 0 ? "Now" : a < 48 ? a + " h ago" : +(a / 24).toFixed(1) + " days ago";
const hourKey = ms => new Date(ms).toISOString().slice(0, 13).replace("T", "/");
export const fmtTime = ms => new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** Hours the picked window asks for (before clipping to what is on record). */
function requestedHours(w, nowMs, keys, slug, starts) {
  if (w.k === "custom") return Math.max(3, Math.min(2160, Math.round(w.custom || 24)));
  if (w.k === "league") {
    const fixed = starts[slug];
    const start = fixed ? Date.parse(fixed) : Math.min(keys.length ? keyTime(keys[0]) : nowMs, nowMs - SPARK_REACH * H);
    return Math.max(3, Math.round((nowMs - start) / H));
  }
  return WINDOWS.find(x => x.k === w.k)?.h ?? 24;
}

/** The grid for window w: which hour each point reads. Pure (no state, no downloads), so
 *  scripts/rollup.mjs can work out the same snapshot list at deploy time. starts = the game's LEAGUE_START. */
export function planGrid(w, slug, nowIso, keys, starts = LEAGUE_START) {
  const nowMs = Math.floor(Date.parse(nowIso) / H) * H;              // the hour of the latest pull
  const have = new Set(keys.filter(k => keyTime(k) < nowMs));        // the latest pull itself is latest.json
  const hist = [...have].sort();
  const histSpan = hist.length ? Math.round((nowMs - keyTime(hist[0])) / H) : 0;
  const requested = requestedHours(w, nowMs, keys, slug, starts);
  // A league under a week old (launch date, else our first pull: hourly pulls start with the league): only our own
  // pulls count. poe.ninja's 7-day sparkline would reach back before the launch and leave every chart empty.
  const started = starts[slug] ? Date.parse(starts[slug]) : keys.length ? Math.min(...keys.map(keyTime)) : -Infinity;
  const young = nowMs - started < SPARK_REACH * H;
  const W = Math.max(1, Math.min(requested, young ? histSpan : Math.max(histSpan, SPARK_REACH)));    // nothing is known before this
  const hS = Math.max(1, Math.round(W / 7)), hM = Math.min(W, Math.max(hS, Math.round(3 * W / 7)));
  const step = Math.max(1, Math.ceil(W / MAX_POINTS)), tol = Math.max(1, Math.floor(step / 2));

  const agos = new Set([0, hS, hM, W]);
  for (let a = step; a < W; a += step) agos.add(a);
  const pts = [...agos].sort((x, y) => y - x).map(a => {
    if (a === 0) return { a, t: nowMs, src: "now" };
    const target = nowMs - a * H;
    for (let d = 0; d <= tol; d++) for (const s of d ? [-1, 1] : [1]) {
      const k = hourKey(target + s * d * H);
      if (have.has(k)) return { a, t: keyTime(k), src: "hist", key: k };
    }
    return { a, t: target, src: a <= SPARK_REACH ? "spark" : "none" };
  });
  return { nowMs, hist, histSpan, requested, young, W, hS, hM, step, pts };
}

/** Builds the grid for state.window and downloads the snapshots it needs. onProgress(done, total). */
export async function buildTimeline(onProgress) {
  const snap = state.snap;
  const { nowMs, hist, histSpan, requested, young, hS, hM, step, pts: grid } = planGrid(state.window, snap.slug, snap.t, state.index?.snapshots || [], G().LEAGUE_START);
  let pts = grid;
  // the deploy bundles the quick windows' snapshots into one file each (scripts/rollup.mjs); fine if it is missing
  if (pts.some(p => p.src === "hist")) await loadRollup(snap.slug, state.window.k);

  // download what the grid needs, a few at a time; a missing file falls back like a gap in history
  const need = [...new Set(pts.filter(p => p.src === "hist").map(p => p.key))], got = new Map(), queue = [...need];
  let done = 0;
  onProgress?.(0, need.length);
  await Promise.all(Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (queue.length) {
      const k = queue.shift();
      try { got.set(k, await loadSnapshot(snap.slug, k)); } catch { /* treated as a gap */ }
      onProgress?.(++done, need.length);
    }
  }));
  for (const p of pts) if (p.src === "hist") { p.snap = got.get(p.key); if (!p.snap) p.src = p.a <= SPARK_REACH ? "spark" : "none"; }
  pts = pts.filter(p => p.src !== "none");

  const near = a => pts.reduce((b, p, i) => Math.abs(p.a - a) < Math.abs(pts[b].a - a) ? i : b, 0);
  const span = pts[0].a;
  const tl = {
    snap, nowMs, requested, young, W: span, hS, hM, step, histSpan, pts, L: pts.length - 1, iS: near(hS), iM: near(hM),
    labels: { short: fmtH(pts[near(hS)].a), mid: fmtH(pts[near(hM)].a), long: fmtH(span) },
    k: Math.min(2, Math.max(.2, Math.sqrt(span / 168))),   // signal thresholds scale with √(window / 7 days)
    files: got.size, sparkPts: pts.filter(p => p.src === "spark").length,
    cache: new Map(), vcache: new Map(),
  };
  tl.note = coverage(tl, hist);
  return tl;
}

function coverage(tl, hist) {
  const parts = [];
  if (state.window.k === "league" && !tl.young && !G().LEAGUE_START[tl.snap.slug]) parts.push(`poe.ninja does not publish league start dates, so this shows everything on record: ${longH(tl.W)}.`);
  else if (tl.young && tl.requested > tl.W) parts.push(`New league: ${longH(Math.max(tl.histSpan, 1))} of prices so far.`);
  else if (tl.requested > tl.W) parts.push(`Nothing on record reaches back ${longH(tl.requested)}; showing ${longH(tl.W)}.`);
  if (tl.sparkPts && !tl.young) {
    parts.push(hist.length
      ? `Hourly history only reaches back ${longH(tl.histSpan)} (first pull ${fmtTime(keyTime(hist[0]))}). Older points in this window come from poe.ninja's daily 7-day sparkline, so moves within a day are smoothed and listing counts (supply) are missing there.`
      : `No hourly history yet: this window is read from poe.ninja's daily 7-day sparkline, so moves within a day are smoothed and supply (listing counts) is not available until pulls accumulate.`);
    return { warn: true, text: parts.join(" ") };
  }
  parts.push(`Built from ${tl.files} hourly pull${tl.files === 1 ? "" : "s"}${tl.step > 1 ? `, one every ${tl.step} h` : ""} plus the latest prices.`);
  return { warn: parts.length > 1, text: parts.join(" ") };
}

/** poe.ninja sparkline as 8 multipliers vs 7 days ago (index 7 = now), or null. */
function sparkCurve(it) {
  if (!it.s || it.s.filter(v => v != null).length < 3) return null;
  let last = 1; const out = [1];
  for (const v of it.s.slice(-7)) { if (v != null) last = 1 + v / 100; out.push(Math.max(.01, last)); }
  while (out.length < 8) out.unshift(1);
  return out;
}
const sparkAt = (S, a) => { const x = Math.max(0, 7 - a / 24), i = Math.min(6, Math.floor(x)), f = x - i; return S[i] + (S[i + 1] - S[i]) * f; };

/** Price (base unit: chaos or exalted) of an item at every grid point (gaps carried over), or null without enough data. */
export function priceSeries(c, it, tl = state.tl) {
  const key = c + "|" + it.id;
  if (tl.cache.has(key)) return tl.cache.get(key);
  const pts = tl.pts, n = pts.length;
  const raw = pts.map(p => p.src === "now" ? it.p : p.src === "hist" ? (p.snap.p[key]?.[0] || null) : undefined);
  const S = sparkCurve(it);
  for (let i = 0; i < n; i++) if (raw[i] === undefined) {
    // scale the daily sparkline to the nearest real price, preferring a newer one
    let j = -1;
    for (let d = 1; d < n && j < 0; d++) { if (raw[i + d] > 0) j = i + d; else if (raw[i - d] > 0) j = i - d; }
    raw[i] = S && j >= 0 ? Math.max(1e-6, raw[j] * sparkAt(S, pts[i].a) / sparkAt(S, pts[j].a)) : null;
  }
  const first = raw.findIndex(v => v > 0), real = raw.filter(v => v > 0).length;
  let s = null;
  if (first >= 0 && real >= Math.min(3, n) && first <= Math.floor(n / 4)) {
    s = raw.slice(); let last = s[first];
    for (let i = 0; i < n; i++) { if (s[i] > 0) last = s[i]; else s[i] = last; }
    // a past point over 4× off the median of its neighbours (±2) is a bad pull: use that median (the latest price stays)
    const t = s.slice();
    for (let i = 0; i < n - 1; i++) { const m = median(t.slice(Math.max(0, i - 2), i + 3)); if (t[i] > 4 * m || t[i] < m / 4) s[i] = m; }
  }
  tl.cache.set(key, s);
  return s;
}

/** Volume (exchange: chaos or exalted traded) or listings (stash) at every grid point; null where unknown (sparkline points). */
export function volSeries(c, it, tl = state.tl) {
  const key = c + "|" + it.id;
  if (!tl.vcache.has(key)) tl.vcache.set(key, tl.pts.map(p => p.src === "now" ? it.v : p.src === "hist" ? (p.snap.p[key]?.[1] ?? null) : null));
  return tl.vcache.get(key);
}
