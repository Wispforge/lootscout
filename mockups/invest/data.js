// Shared by the three Investments mockups: loads the real data and runs js/invest.js on it, so every number
// on the mockups is computed, not typed. Serve the repo root (e.g. python -m http.server 8123).
import { leagueDay, summary, standing, ceiling, band, plan, backtest, unitCap, priceOn } from "../../js/invest.js";
import { WATCH, INVEST_LEAGUES } from "../../js/investdata.js";
import { LEAGUE_START, EX } from "../../js/config.js";

const get = u => fetch(u).then(r => r.ok ? r.json() : null);
export const NAMES = INVEST_LEAGUES.map(l => l.name);
export const RECENT = NAMES.slice(-4);          // decision 3a: price levels from the last 4 leagues
export const SELL = 90;

export async function load() {
  const [hist, latest, extra, idx] = await Promise.all([get("data/invest/history.json"), get("data/latest.json"), get("data/extra.json"), get("data/history/covens/index.json")]);
  const day = leagueDay(latest.t, LEAGUE_START.covens);
  // This league's own path: the last snapshot of each date (hourly history from day 17).
  const lastOfDate = {};
  for (const k of idx.snapshots) lastOfDate[k.slice(0, 10)] = k;
  const snaps = await Promise.all(Object.values(lastOfDate).map(k => get(`data/history/covens/${k}.json`)));
  const items = WATCH.map(w => {
    const [c, id] = w.live.split("|"), row = (latest.cats[c] ?? extra?.cats[c] ?? []).find(x => x.id === id);
    const fromExtra = !latest.cats[c];
    const now = row ? row.p / latest.div : null;
    const cap = row ? (EX.includes(c) ? unitCap({ priceC: row.p, volC: row.v }) : unitCap({ listings: row.v })) : null;
    const path = fromExtra ? [] : snaps.filter(Boolean).map(s => {
      const v = s.p[w.live];
      return v ? { d: leagueDay(s.t, LEAGUE_START.covens) + new Date(s.t).getUTCHours() / 24, v: v[0] / s.div } : null;
    }).filter(Boolean);
    if (now != null) path.push({ d: day + new Date(latest.t).getUTCHours() / 24, v: now });
    return {
      ...w, cat: c, icon: row?.i, now, nowC: row?.p, vol: row?.v, exchange: EX.includes(c), stale: fromExtra, cap, path,
      st: summary(hist, w.id, NAMES, day, SELL),
      early: summary(hist, w.id, NAMES, 3, 30),
      stand: now != null ? standing(hist, w.id, RECENT, day, now) : null,
      ceil: ceiling(hist, w.id, NAMES, SELL),
      bandAbs: band(hist, w.id, RECENT, { mode: "abs", days: 140 }),
    };
  });
  return { hist, latest, day, items, div: latest.div };
}

export function planFor(D, budget, buy = D.day, sell = SELL) {
  const its = D.items.map(it => ({ id: it.id, price: it.now, cap: it.cap, ceil: ceiling(D.hist, it.id, NAMES, sell),
    st: buy === D.day && sell === SELL ? it.st : summary(D.hist, it.id, NAMES, buy, sell) }));
  return plan({ budget, items: its });
}

export function backtestFor(D, budget, buy = D.day, sell = SELL) {
  const caps = Object.fromEntries(D.items.map(it => [it.id, it.cap]));
  return backtest(D.hist, NAMES, D.items.map(it => it.id), { budget, buy, sell, caps });
}

// ---- formatting, matching the site (▲▼◆ + colour, ±1.5% flat) ----
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const dir = v => v > .015 ? "up" : v < -.015 ? "down" : "flat";
export const pct = (v, plain) => v == null ? "–" : `<span class="${dir(v)}">${plain ? "" : v > .015 ? "▲ " : v < -.015 ? "▼ " : "◆ "}${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v * 100))}%</span>`;
export const dv = x => x == null ? "–" : x >= 100 ? Math.round(x).toLocaleString("en-US") : x >= 10 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toFixed(2);
export const RAR = { currency: "currency", fragment: "currency", invitation: "magic", card: "div", unique: "unique", gem: "gem" };
export const icon = (it, size = 28) => it.icon ? `<img class="ic" src="icons/${it.icon}.png" width="${size}" height="${size}" alt="" loading="lazy">`
  : `<span class="ic ic-${it.g}" style="width:${size}px;height:${size}px"></span>`;
export const WHY = {
  few: "Too little history: fewer than 5 past leagues.",
  weak: "In a bad league it did worse than just holding divines.",
  high: "Already dearer than it got by day 90 in any of the last 4 leagues.",
  dear: "One costs more than 40% of your budget.",
  thin: "The market is too small to buy even one without moving the price.",
  more: "Passed every rule; your budget was already spread over better ones.",
  nofit: "Didn't fit in what was left.",
  noprice: "No price this league yet.",
};

/** Band chart: past range (recent leagues) as a shaded band, their median as a line, this league on top. */
export function bandSvg(it, { w = 640, h = 220, day, sell = SELL, compact = false } = {}) {
  const b = it.bandAbs, pts = b.map((x, d) => x && { d, ...x }).filter(Boolean);
  if (!pts.length) return `<p class="mute small">Not enough history for a chart.</p>`;
  const maxD = 140, padL = compact ? 4 : 44, padR = compact ? 4 : 12, padT = 10, padB = compact ? 4 : 24;
  const top = Math.max(...pts.map(p => p.max), ...(it.path.map(p => p.v)), it.now ?? 0) * 1.08;
  const X = d => padL + (w - padL - padR) * d / maxD, Y = v => padT + (h - padT - padB) * (1 - v / top);
  const area = pts.map(p => `${X(p.d).toFixed(1)},${Y(p.max).toFixed(1)}`).join(" ") + " " + [...pts].reverse().map(p => `${X(p.d).toFixed(1)},${Y(p.min).toFixed(1)}`).join(" ");
  const med = pts.map((p, i) => `${i ? "L" : "M"}${X(p.d).toFixed(1)},${Y(p.med).toFixed(1)}`).join("");
  const cur = it.path.map((p, i) => `${i ? "L" : "M"}${X(p.d).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
  const last = it.path.at(-1);
  let axes = "";
  if (!compact) {
    for (const d of [0, 30, 60, 90, 120]) axes += `<line x1="${X(d)}" x2="${X(d)}" y1="${padT}" y2="${h - padB}" class="bg-grid"/><text x="${X(d)}" y="${h - 6}" class="ax" text-anchor="middle">day ${d}</text>`;
    for (const f of [0.5, 1]) { const v = top / 1.08 * f; axes += `<text x="${padL - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${dv(v)}</text>`; }
  }
  return `<svg class="band" viewBox="0 0 ${w} ${h}" preserveAspectRatio="${compact ? "none" : "xMidYMid meet"}" role="img" aria-label="${esc(it.n)}: usual price by league day, last 4 leagues, with this league">
    ${axes}
    <rect x="${X(day)}" y="${padT}" width="${X(sell) - X(day)}" height="${h - padT - padB}" class="hold"/>
    <polygon points="${area}" class="b-area"/>
    <path d="${med}" class="b-med"/>
    ${cur ? `<path d="${cur}" class="b-cur"/>` : ""}
    ${last ? `<circle cx="${X(last.d)}" cy="${Y(last.v)}" r="${compact ? 3 : 4.5}" class="b-now"/>` : ""}
  </svg>`;
}

/** The site's bar (Investments tab selected), the toolbar's chips and the footer, for every mockup. */
export function chrome(D, inner) {
  const ago = Math.round((Date.now() - Date.parse(D.latest.t)) / 6e4);
  return `<div class="bar"><div class="bar-in"><a class="logo" href="mockups/invest/">LootScout</a>
    <nav role="tablist" aria-label="Sections">${["Farms", "Prices", "Bosses", "Flips", "Investments"].map(t => `<button role="tab" aria-selected="${t === "Investments"}">${t}</button>`).join("")}</nav></div></div>
  <main>
    <div class="toolbar"><div class="winrow"><span class="pill">League <b>Covens</b></span><span class="pill">League day <b>${D.day}</b></span></div>
      <div class="tools"><span class="pill">1 Divine <b>${Math.round(D.div)}c</b></span><span class="pill">Updated <b>${ago < 90 ? ago + " min" : Math.round(ago / 60) + " h"} ago</b></span><button class="qbtn" aria-label="How to read this">?</button></div></div>
    ${inner}
    <p class="credit">Past-league prices: poe.ninja data dumps (CC BY-SA). Asking prices, not sales; in-game currency only, not real-money advice.</p>
  </main>
  <footer class="small mute">Price data from <a href="https://poe.ninja" rel="noopener">poe.ninja</a>, pulled hourly. This site is not affiliated with or endorsed by Grinding Gear Games. Item art © Grinding Gear Games.</footer>`;
}
