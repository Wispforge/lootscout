// Investments model: league days, prices in divines, returns, the usual band, the planner and the backtest.
// Pure functions over data/invest/history.json (`hist`) and data/invest/leagues.json (`leagues`); no DOM, so
// node --test can run them (test/invest.test.mjs). See CLAUDE.md "Investments".
//
// hist = { div: {League: [chaos per divine per day]}, items: {id: {League: {p: [chaos|null], q: "HML-"}}} }
// Day 0 is a league's first day (UTC date of its launch). Every return is measured in divines (the price
// divided by that day's Divine Orb price), so 0% means "as good as holding divines"; chaos is shown too.

export const DAY = 864e5;

export const DEFAULTS = {
  win: 2,            // a day's price = median of that day and `win` days either side ...
  minBuyDiv: 0.1,    // ... a trade needs the item to cost at least this much on the buy day ...
  minGood: 0.6,      // ... and a High/Medium price on this share of the days held
  minLeagues: 5,     // the planner only uses items with this many past leagues of data
  maxShare: 0.4,     // no item takes more than this share of the budget
  maxItems: 5,       // "a few items": the planner spreads over at most this many
  volShare: 0.05,    // buy at most this share of an exchange item's daily traded volume ...
  listShare: 0.1,    // ... or of a stash item's current listings
  recent: 4,         // the "usual price" level comes from this many latest leagues: levels drift up
                     // league after league (Mirror on day 25: 212 div in Kalandra, 762 in Allflame)
};

const opt = o => ({ ...DEFAULTS, ...o });
const good = c => c === "H" || c === "M";

export function median(a) {
  const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y), m = s.length >> 1;
  return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Linear-interpolated quantile (q in 0..1) of the finite values, null if none. */
export function quantile(a, q) {
  const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y);
  if (!s.length) return null;
  const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

/** League day of time `t` (ms or ISO) for a league that started at `start` (ISO): day 0 = the launch date. */
export function leagueDay(t, start) {
  const s = new Date(start), d0 = Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate());
  return Math.floor((new Date(t).getTime() - d0) / DAY);
}

/** Smoothed price of item `id` in league `L` on day `d`: {c: chaos, d: divines} from the High/Medium prices
 *  of days d-win .. d+win (median), or null when there are none. With o.low, Low-rated prices are used when
 *  there is no better one (then {.., low: true}). */
export function priceOn(hist, id, L, d, o) {
  const { win, low } = opt(o), it = hist.items[id]?.[L], div = hist.div[L];
  if (!it || !div || d < 0) return null;
  const c = [], v = [], lc = [], lv = [];
  for (let j = d - win; j <= d + win; j++) {
    if (it.p[j] == null || div[j] == null) continue;
    if (good(it.q[j])) { c.push(it.p[j]); v.push(it.p[j] / div[j]); }
    else { lc.push(it.p[j]); lv.push(it.p[j] / div[j]); }
  }
  if (c.length) return { c: median(c), d: median(v) };
  return low && lc.length ? { c: median(lc), d: median(lv), low: true } : null;
}

/** Share of days b..s with a High/Medium price. */
function goodShare(it, b, s) {
  let n = 0;
  for (let j = b; j <= s; j++) if (good(it.q[j])) n++;
  return n / (s - b + 1);
}

/** Buying on day b and selling on day s of league L: returns in divines (rd) and chaos (rc), or null when the
 *  league is too short, a price is missing, the item is under minBuyDiv or too rarely priced in between. */
export function trade(hist, id, L, b, s, o) {
  const p = opt(o), it = hist.items[id]?.[L];
  if (!it || !(s > b) || s >= it.p.length) return null;
  const pb = priceOn(hist, id, L, b, p), ps = priceOn(hist, id, L, s, p);
  if (!pb || !ps || pb.d < p.minBuyDiv || goodShare(it, b, s) < p.minGood) return null;
  return { league: L, rd: ps.d / pb.d - 1, rc: ps.c / pb.c - 1, buy: pb.d, sell: ps.d };
}

/** Summary of trades: n, hit (share up in divines), med, worst, best, low (lower quartile, the "bad-league
 *  return": in 3 of 4 leagues it did at least this well), medC (median in chaos). */
export function stats(trades) {
  const rd = trades.map(t => t.rd);
  return {
    n: trades.length,
    hit: trades.length ? rd.filter(x => x > 0).length / trades.length : null,
    med: median(rd), worst: trades.length ? Math.min(...rd) : null, best: trades.length ? Math.max(...rd) : null,
    low: quantile(rd, 0.25), medC: median(trades.map(t => t.rc)),
  };
}

/** Day of the highest smoothed divine price in league L (from day 3: launch prices are noise), or null. */
export function peakDay(hist, id, L, o) {
  const it = hist.items[id]?.[L];
  if (!it) return null;
  let best = -Infinity, day = null;
  for (let d = 3; d < it.p.length - 1; d++) {
    const p = priceOn(hist, id, L, d, o);
    if (p && p.d > best) { best = p.d; day = d; }
  }
  return day;
}

/** Everything the item list needs for one item: stats of buy day b -> sell day s over `names` (league names),
 *  the trades, and the usual (median) peak day. */
export function summary(hist, id, names, b, s, o) {
  const trades = names.map(L => trade(hist, id, L, b, s, o)).filter(Boolean);
  const peaks = names.map(L => peakDay(hist, id, L, o)).filter(x => x != null);
  return { ...stats(trades), trades, peak: median(peaks), peakN: peaks.length };
}

/** The usual path: for each day 0..days-1, {d, min, med, max, n} over the leagues in `names`.
 *  mode "abs": price in divines. mode "rel": price ÷ that league's price on day `anchor` (1 = the anchor
 *  day), which compares the shape of the path, not the level. Days with fewer than 3 leagues are null. */
export function band(hist, id, names, { mode = "abs", anchor = 0, days } = {}, o) {
  const len = days ?? Math.max(0, ...names.map(L => hist.div[L]?.length ?? 0));
  const base = Object.fromEntries(names.map(L => [L, mode === "rel" ? priceOn(hist, id, L, anchor, o)?.d : 1]));
  const out = [];
  for (let d = 0; d < len; d++) {
    const v = [];
    for (const L of names) {
      if (!base[L]) continue;
      const p = priceOn(hist, id, L, d, o);
      if (p) v.push(p.d / base[L]);
    }
    out.push(v.length >= 3 ? { d, min: Math.min(...v), med: median(v), max: Math.max(...v), n: v.length } : null);
  }
  return out;
}

/** Where this league stands on day `day`: its price now (divines) against the past leagues' prices that day.
 *  {usual: median past price, diff: now ÷ usual − 1, below: share of past leagues that were cheaper, n}. */
export function standing(hist, id, names, day, now, o) {
  const v = names.map(L => priceOn(hist, id, L, day, o)?.d).filter(x => x != null);
  if (v.length < 3 || !(now > 0)) return null;
  const usual = median(v);
  return { usual, diff: now / usual - 1, below: v.filter(x => x < now).length / v.length, n: v.length };
}

/** The highest price (divines) on day `d` over the last `recent` leagues of `names`: the "ceiling" the planner
 *  checks (an item already dearer than it ever was on the sell day lately is skipped). null with no data. */
export function ceiling(hist, id, names, d, o) {
  const p = opt(o), v = names.slice(-p.recent).map(L => priceOn(hist, id, L, d, p)?.d).filter(x => x != null);
  return v.length ? Math.max(...v) : null;
}

/** Same day, other measure: how much the item has risen since day `from` in this league (nowRise, e.g. 0.3 =
 *  +30%) against how much it usually had by then. {usual, diff: nowRise − usual (in points), n}. */
export function riseStanding(hist, id, names, from, day, nowRise, o) {
  const v = names.map(L => trade(hist, id, L, from, day, { ...o, minGood: 0 })?.rd).filter(x => x != null);
  if (v.length < 3 || nowRise == null) return null;
  const usual = median(v);
  return { usual, diff: nowRise - usual, n: v.length };
}

/** Units the market can take: exchange items a share of the chaos traded per day, stash items a share of the
 *  listings. null = no limit known (the backtest: the dumps have no volume). */
export function unitCap({ priceC, volC, listings }, o) {
  const p = opt(o);
  if (volC != null && priceC > 0) return Math.floor(volC * p.volShare / priceC);
  if (listings != null) return Math.floor(listings * p.listShare);
  return null;
}

/** The budget planner. budget in divines; items = [{id, price (divines now), cap (units or null), st (summary),
 *  ceil (optional: ceiling() on the sell day)}].
 *  Rules, in order:
 *   1. needs st.n >= minLeagues past leagues ("few"),
 *   2. its bad-league return st.low must beat holding divines ("weak"),
 *   3. the market must take at least one unit (cap >= 1, "thin"),
 *   4. it must cost less than its ceiling: already dearer than on the sell day in any recent league ("high"),
 *   5. one unit must fit in maxShare of the budget ("dear").
 *  The best maxItems by st.low are bought one whole unit at a time, always topping up the item with the least
 *  spent so far (ties: better st.low), until nothing more fits; each stops at its cap and at maxShare. When
 *  all of them are stuck at a cap or the share limit and budget is left, the next item joins (so maxItems is
 *  "a few", not a hard stop).
 *  Returns {rows: [{id, units, cost, share, st}], skipped: [{id, why, ...}], spent, left, outcome}. */
export function plan({ budget, items }, o) {
  const p = opt(o), rows = [], skipped = [];
  const ok = [];
  for (const it of items) {
    const st = it.st;
    if (!st || st.n < p.minLeagues) skipped.push({ id: it.id, why: "few", n: st?.n ?? 0 });
    else if (!(st.low > 0)) skipped.push({ id: it.id, why: "weak", low: st.low });
    else if (!(it.price > 0)) skipped.push({ id: it.id, why: "noprice" });
    else if (it.cap != null && it.cap < 1) skipped.push({ id: it.id, why: "thin" });
    else if (it.ceil != null && it.price >= it.ceil) skipped.push({ id: it.id, why: "high", price: it.price, ceil: it.ceil });
    else if (it.price > budget * p.maxShare) skipped.push({ id: it.id, why: "dear", price: it.price });
    else ok.push(it);
  }
  ok.sort((a, b) => b.st.low - a.st.low || b.st.med - a.st.med);
  const pick = ok.slice(0, p.maxItems).map(it => ({ ...it, units: 0, cost: 0 }));
  const rest = ok.slice(p.maxItems);
  let left = budget;
  const room = x => x.price <= left + 1e-9 && x.cost + x.price <= budget * p.maxShare + 1e-9 && (x.cap == null || x.units < x.cap);
  for (;;) {
    const can = pick.filter(room);
    if (!can.length) {
      // the picked items are full: let the best waiting item that still fits in
      const j = rest.findIndex(it => room({ ...it, units: 0, cost: 0 }));
      if (j < 0) break;
      pick.push({ ...rest.splice(j, 1)[0], units: 0, cost: 0 });
      continue;
    }
    can.sort((a, b) => a.cost - b.cost || b.st.low - a.st.low);
    const x = can[0];
    x.units++; x.cost += x.price; left -= x.price;
  }
  for (const it of rest) skipped.push({ id: it.id, why: "more", low: it.st.low });
  for (const x of pick) {
    if (x.units) rows.push({ id: x.id, units: x.units, price: x.price, cost: x.cost, share: x.cost / budget, cap: x.cap, st: x.st });
    else skipped.push({ id: x.id, why: "nofit", price: x.price });
  }
  const spent = budget - left;
  return { rows, skipped, spent, left, outcome: outcome(rows, budget) };
}

/** What a plan would have returned in each past league (in divines): the items held at their return there,
 *  the unspent budget at 0% (still divines). An item with no trade in a league counts at its own median
 *  and the league is marked partial. {perLeague: [{league, r, partial}], med, worst, hit}. */
export function outcome(rows, budget) {
  const names = [...new Set(rows.flatMap(r => r.st.trades.map(t => t.league)))];
  const perLeague = names.map(L => {
    let value = budget, partial = false;
    for (const r of rows) {
      const t = r.st.trades.find(t => t.league === L);
      if (!t) partial = true;
      value += r.cost * (t ? t.rd : r.st.med);
    }
    return { league: L, r: value / budget - 1, partial };
  });
  const r = perLeague.map(x => x.r);
  return { perLeague, med: median(r), worst: r.length ? Math.min(...r) : null, hit: r.length ? r.filter(x => x > 0).length / r.length : null };
}

/** "How this advice would have done": for each of the last `last` leagues in `names` (oldest first), plan
 *  with only the leagues before it (at least minPrior), buy at that league's day-`buy` prices, sell at its
 *  day-`sell` prices. The dumps have no volume, so `caps` ({id: units}, e.g. this league's unitCap) stands in
 *  for every league; without it there is no limit. A sell price missing on the day is taken from the High/
 *  Medium prices of the surrounding week (`approx`); with none the item counts as sold at its buy price
 *  (`unsold`). Low-rated prices are never used: allowing them let thin items with doubtful late prices
 *  inflate the result (tried 2026-12-08). Returns [{league, prior, plan, r (divines), rc (chaos), approx, unsold}]. */
export function sellPrice(hist, id, L, d, o) {
  return priceOn(hist, id, L, d, o) ?? priceOn(hist, id, L, d, { ...o, win: 7, low: false });
}

export function backtest(hist, names, ids, { budget, buy, sell, last = 8, minPrior = 3, caps = {}, useCeil = true }, o) {
  const p = opt(o), out = [];
  for (let i = Math.max(minPrior, names.length - last); i < names.length; i++) {
    const L = names[i], prior = names.slice(0, i);
    const items = ids.map(id => ({ id, price: priceOn(hist, id, L, buy, p)?.d, cap: caps[id] ?? null, st: summary(hist, id, prior, buy, sell, p),
      ceil: useCeil ? ceiling(hist, id, prior, sell, p) : null }));
    const pl = plan({ budget, items }, { ...p, minLeagues: Math.min(p.minLeagues, minPrior) });
    let value = pl.left;
    const unsold = [], approx = [];
    for (const r of pl.rows) {
      const ex = priceOn(hist, r.id, L, sell, p), ps = ex ?? sellPrice(hist, r.id, L, sell, p);
      if (!ps) unsold.push(r.id); else if (!ex) approx.push(r.id);
      value += r.units * (ps ? ps.d : r.price);
    }
    const div = hist.div[L], dc = div[sell] && div[buy] ? div[sell] / div[buy] : null;
    out.push({ league: L, prior: prior.length, plan: pl, r: value / budget - 1, rc: dc ? value * dc / budget - 1 : null, approx, unsold });
  }
  return out;
}
