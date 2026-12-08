// Shared by scripts/dumps.mjs and scripts/invest-scan.mjs: cleaning of a reduced league's daily prices.

const SPIKE_WIN = 7;     // compare each day with the days up to a week either side
const SPIKE_X = 4;       // a day more than 4x above or below their median (in divines) is a bad price
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Drops single bad prices: a day whose divine price is over SPIKE_X times above or below the median of the
 *  days around it (needs 4+ of them). Catches runs of up to ~5 bad days, e.g. Allflame's Mirror at ~1,000c
 *  rated Medium on days 58-62. Returns a new {p, q}. */
export function cleanItem(it, div) {
  const p = it.p.slice(), q = it.q.split("");
  const dv = it.p.map((v, d) => v != null && div[d] ? v / div[d] : null);
  for (let d = 0; d < p.length; d++) {
    if (dv[d] == null) continue;
    const near = [];
    for (let j = Math.max(0, d - SPIKE_WIN); j <= Math.min(p.length - 1, d + SPIKE_WIN); j++) if (j !== d && dv[j] != null) near.push(dv[j]);
    if (near.length < 4) continue;
    const m = median(near);
    if (dv[d] > m * SPIKE_X || dv[d] < m / SPIKE_X) { p[d] = null; q[d] = "-"; }
  }
  return { p, q: q.join("") };
}

/** One series from several dump keys (renames, variant splits): each day takes the first key with a price. */
export function mergeKeys(red, keys) {
  const found = keys.map(k => red.items[k]).filter(Boolean);
  if (!found.length) return null;
  if (found.length === 1) return found[0];
  const p = [], q = [];
  for (let d = 0; d < red.days; d++) {
    const it = found.find(x => x.p[d] != null);
    p.push(it ? it.p[d] : null); q.push(it ? it.q[d] : "-");
  }
  return { p, q: q.join("") };
}
