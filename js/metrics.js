// Price maths over the current window (state.tl). Rules: CLAUDE.md "Scoring rules".
import { state, G } from "./state.js";
import { priceSeries, volSeries } from "./timeline.js";

export const clamp = x => Math.max(-.7, Math.min(2, x));
export const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : 1; };
/** Stash-priced (listing counts): farm stash categories plus the Bosses tab rows (uniques, gems, viscera). */
export const isStash = c => G().ST.includes(c) || !!state.snap?.boss?.[c];
/** Thresholds in base units for the loaded prices (js/games.js `th`): PoE1 fixed chaos, PoE2 shares of a divine. */
let thc = null;
export const TH = () => thc?.snap === state.snap ? thc.v : (thc = { snap: state.snap, v: G().th(state.snap?.div) }).v;
/** Liquid enough to count: stash ≥10 listings, exchange ≥ TH().liquid traded (PoE1 200c). */
export const liquid = (it, c) => isStash(c) ? it.v >= TH().listed : it.v >= TH().liquid;
export const find = (c, id) => (state.snap.cats[c] || []).find(i => i.n === id || i.id === id);
export const byId = (c, id) => (state.snap.cats[c] || state.snap.boss?.[c] || []).find(i => i.id === id);

/** The typical liquid item at each grid point, as a share of its latest price. */
export function market(tl = state.tl) {
  if (!tl.market) {
    const all = [];
    for (const c in state.snap.cats) for (const it of state.snap.cats[c]) { const s = priceSeries(c, it, tl); if (s && it.p >= TH().market && liquid(it, c)) all.push(s); }
    tl.market = tl.pts.map((_, i) => median(all.map(s => s[i] / s[tl.L])));
  }
  return tl.market;
}

export function divSeries(tl = state.tl) { const d = find("Currency", "Divine Orb"); return d && priceSeries("Currency", d, tl); }

/** Series in a unit: chaos ("c"), divines ("div"), or relative to the market median ("rel"). */
export function adjusted(c, it, unit = state.unit, tl = state.tl) {
  const s = priceSeries(c, it, tl); if (!s) return null;
  if (unit === "c") return s;
  if (unit === "rel") { const m = market(tl); return s.map((v, i) => v / m[i]); }
  const ds = divSeries(tl);
  return ds ? s.map((v, i) => v / ds[i]) : s;
}
/** short / mid / long = change since state.tl.iS / iM / the window start. */
export const changes = (s, tl = state.tl) => ({ short: s[tl.L] / s[tl.iS] - 1, mid: s[tl.L] / s[tl.iM] - 1, long: s[tl.L] / s[0] - 1 });
/** The same, capped: what a drop adds to its farm, so one price spike can't carry the whole farm. */
const capped = (s, tl) => { const c = changes(s, tl); for (const k in c) c[k] = clamp(c[k]); return c; };

/** Supply: change in listing count from the oldest pull in the window with a count to now.
 *  Stash categories only (the currency exchange publishes no listing counts). {ch, span, base, tight} or null.
 *  ch is null when hourly history does not reach into the window yet. */
export function supply(c, it, tl = state.tl) {
  if (!isStash(c)) return null;
  const v = volSeries(c, it, tl), i0 = v.findIndex(x => x != null);
  if (i0 < 0 || i0 === tl.L || !(v[i0] >= 5)) return { ch: null };
  const s = priceSeries(c, it, tl), pch = s ? s[tl.L] / s[i0] - 1 : 0;
  const ch = it.v / v[i0] - 1;
  // listings fall first, price follows: flag falling supply while the price has not run yet
  return { ch, span: tl.pts[i0].a, base: v[i0], tight: ch <= -.15 && v[i0] >= 10 && pch < .1 };
}

const sinceMedian = new WeakMap();
/** Change since the picked history snapshot, in the chosen unit. */
export function sinceChange(c, it) {
  const h = state.compare; if (!h) return null;
  const o = h.p[c + "|" + it.id]; if (!o || !o[0]) return null;
  if (state.unit === "c") return it.p / o[0] - 1;
  if (state.unit === "div") return (it.p / state.snap.div) / (o[0] / h.div) - 1;
  if (!sinceMedian.has(h)) {
    const all = [];
    for (const k in state.snap.cats) for (const x of state.snap.cats[k]) { const p = h.p[k + "|" + x.id]; if (p && p[0] && x.p >= TH().market && liquid(x, k)) all.push(x.p / p[0]); }
    sinceMedian.set(h, median(all));
  }
  return (it.p / o[0]) / sinceMedian.get(h) - 1;
}

/** Weighted basket of a farm's priced drops. */
export function basket(farm, unit = state.unit, tl = state.tl) {
  const items = [];
  for (const [c, re] of farm.drops) for (const it of state.snap.cats[c] || []) {
    if (!re.test(it.n) || !(it.p > 0)) continue;
    const s = adjusted(c, it, unit, tl);
    const w = s && liquid(it, c) ? Math.sqrt(isStash(c) ? it.p * it.v : it.v) : 0;
    items.push({ c, it, s, w });
  }
  const used = items.filter(x => x.w > 0);
  let total = used.reduce((a, x) => a + x.w, 0);
  if (!total) return { items, used, empty: true };
  // no single item above 40% of a basket with three or more items
  if (used.length > 2) { const cap = total * .4; used.forEach(x => x.w = Math.min(x.w, cap)); total = used.reduce((a, x) => a + x.w, 0); }
  // drop-value index, window start = 1: weighted mean of each drop's price ÷ its price at the start,
  // capped like each drop's change, so idx[L] = 1 + long exactly
  const idx = tl.pts.map((_, i) => 1 + used.reduce((a, x) => a + x.w * clamp(x.s[i] / x.s[0] - 1), 0) / total);
  used.forEach(x => x.ch = capped(x.s, tl));
  const avg = k => used.reduce((a, x) => a + x.w * x.ch[k], 0) / total;
  const r = { items, used, idx, short: avg("short"), mid: avg("mid"), long: avg("long") };
  r.score = r.short * .5 + r.mid * .5;
  r.breadth = used.filter(x => x.ch.mid > 0).length / used.length;
  const sc = used.map(x => [x.w, sinceChange(x.c, x.it)]).filter(a => a[1] != null);
  r.since = sc.length ? sc.reduce((a, [w, v]) => a + w * clamp(v), 0) / sc.reduce((a, [w]) => a + w, 0) : null;
  // supply: weighted listing change of the basket's stash items (if history covers them)
  const st = used.filter(x => isStash(x.c)), stW = st.reduce((a, x) => a + x.w, 0);
  const sp = st.map(x => [x.w, supply(x.c, x.it, tl)]).filter(([, s]) => s && s.ch != null);
  r.supplyShare = stW / total;
  r.supply = sp.length ? sp.reduce((a, [w, s]) => a + w * clamp(s.ch), 0) / sp.reduce((a, [w]) => a + w, 0) : null;
  r.supplySpan = sp.length ? Math.max(...sp.map(([, s]) => s.span)) : null;
  return r;
}

export function allItems() {
  const out = [];
  for (const c in state.snap.cats) for (const it of state.snap.cats[c]) if (it.p > 0) out.push({ c, it, s: adjusted(c, it) });
  return out;
}
