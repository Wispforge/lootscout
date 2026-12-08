// Investments: how the watched items usually move through a league (by league day, from poe.ninja's
// past-league dumps in data/invest/history.json), where this league stands against that, a planner for a
// budget in divines, and how the same advice would have done in the last 8 leagues. Every return is
// measured against holding divines. The model is js/invest.js; the watch list js/investdata.js.
// A row opens the item in the detail drawer (registerPanel "invest" below). See CLAUDE.md "Investments".
import { state } from "../state.js";
import { EX, LEAGUE_START } from "../config.js";
import { WATCH, INVEST_LEAGUES } from "../investdata.js";
import { leagueDay, summary, standing, ceiling, band, plan, backtest, unitCap } from "../invest.js";
import { loadExtra, loadSnapshot } from "../data.js";
import { esc, pct, icon, rarity } from "../ui.js";
import { registerPanel, openPanel, wireRows, refreshDetail } from "../detail.js";
import { gl } from "../glossary.js";

const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };

const NAMES = INVEST_LEAGUES.map(l => l.name);
const RECENT = NAMES.slice(-4);   // "usual price" levels: the last 4 leagues (prices drift up league by league)
const SELLS = [60, 90, 120], MAXD = 140;
const opts = { budget: Math.max(1, Number(read("invest.budget")) || 300), sell: SELLS.includes(Number(read("invest.sell"))) ? Number(read("invest.sell")) : 90 };

let hist = null, loading = null, failed = null, D = null, paths = null, pathsFor = null;

/** Lazy: history.json (~80 KB gzipped) on first visit. Watched uniques/gems come from latest.json's
 *  "boss" rows; only if one is missing there (older data) is extra.json (several MB) fetched. */
function ensure(root) {
  if (hist || loading) return;
  loading = fetch("data/invest/history.json").then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(h => { hist = h; }).catch(e => { failed = e.message; }).finally(() => { loading = null; if (root.isConnected && state.tab === "invest") { root.innerHTML = TAB.render(); TAB.mount(root); } });
}

function rowOf(c, id, extra) {
  for (const src of [state.snap.cats, state.snap.boss || {}, extra?.cats || {}]) { const x = src[c]?.find(r => r.id === id); if (x) return x; }
  return null;
}

/** Everything the page shows, computed once per price pull (and per sell day). */
function compute(extra) {
  const start = LEAGUE_START[state.snap.slug];
  const day = start ? leagueDay(state.snap.t, start) : null, div = state.snap.div;
  const items = WATCH.map(w => {
    const [c, id] = w.live.split("|"), row = rowOf(c, id, extra), ex = EX.includes(c);
    const now = row ? row.p / div : null;
    return { ...w, c, row, now, ex,
      cap: row ? (ex ? unitCap({ priceC: row.p, volC: row.v }) : unitCap({ listings: row.v })) : null,
      st: day != null ? summary(hist, w.id, NAMES, day, opts.sell) : null,
      early: summary(hist, w.id, NAMES, 3, 30),
      stand: now != null && day != null ? standing(hist, w.id, RECENT, day, now) : null,
      ceil: ceiling(hist, w.id, NAMES, opts.sell),
      bandAbs: band(hist, w.id, RECENT, { mode: "abs", days: MAXD }) };
  });
  return { key: state.snap.t + "|" + opts.sell, day, items, start };
}

const dv = x => x == null ? "–" : x >= 100 ? Math.round(x).toLocaleString("en-US") : x >= 10 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toFixed(2);
const nameOf = it => `<span class="c-${rarity(it.c)}">${esc(it.n)}</span>`;
const ico = (it, s) => icon(it.row || {}, it.c, s);
const upOf = s => s?.n ? `${Math.round(s.hit * s.n)} of ${s.n}` : "–";
const byId = id => D.items.find(i => i.id === id);
const WHY = {
  few: "too little history: fewer than 5 past leagues",
  weak: "in a bad league it did worse than holding divines",
  high: () => `already dearer than it got by day ${opts.sell} in any of the last 4 leagues`,
  dear: "one costs more than 40% of your budget",
  thin: "the market is too small to buy even one without moving the price",
  more: "passed every rule; your budget went to better ones",
  nofit: "did not fit in what was left",
  noprice: "no price this league yet",
};
const why = k => typeof WHY[k] === "function" ? WHY[k]() : WHY[k];

/** "2.1× usual" / "+40% vs usual" tag against the usual price on this league day (last 4 leagues). */
function standTag(it) {
  if (!it.stand) return `<span class="vtag stale"${gl("usual")}>${it.now == null ? "no price yet" : "no usual price"}</span>`;
  const d = it.stand.diff, txt = d >= 1 ? `${(d + 1).toFixed(1)}× usual` : `${d > 0 ? "+" : "−"}${Math.abs(Math.round(d * 100))}% vs usual`;
  if (it.now >= (it.ceil ?? Infinity)) return `<span class="vtag hot"${gl("ceiling")} tabindex="0">past its day-${opts.sell} high</span>`;
  return `<span class="vtag${d > .25 ? " hot" : d < -.15 ? " cool" : ""}"${gl("usual")} tabindex="0">${Math.abs(d) <= .15 ? "about usual" : txt}</span>`;
}

/** Band chart: the last 4 leagues' lowest-to-highest price by league day, their middle (dashed), this league on top. */
function bandSvg(it, { w = 640, h = 220, compact = false, path = [] } = {}) {
  const pts = it.bandAbs.map((x, d) => x && { d, ...x }).filter(Boolean);
  if (!pts.length) return compact ? "" : `<p class="small mute">Not enough history for a chart.</p>`;
  const cur = [...path]; if (it.now != null && D.day != null) cur.push({ d: D.day + new Date(state.snap.t).getUTCHours() / 24, v: it.now });
  const padL = compact ? 2 : 44, padR = compact ? 2 : 12, padT = compact ? 3 : 10, padB = compact ? 3 : 24;
  const top = Math.max(...pts.map(p => p.max), ...cur.map(p => p.v)) * 1.08;
  const X = d => padL + (w - padL - padR) * d / MAXD, Y = v => padT + (h - padT - padB) * (1 - v / top);
  const area = pts.map(p => `${X(p.d).toFixed(1)},${Y(p.max).toFixed(1)}`).join(" ") + " " + [...pts].reverse().map(p => `${X(p.d).toFixed(1)},${Y(p.min).toFixed(1)}`).join(" ");
  const line = a => a.map((p, i) => `${i ? "L" : "M"}${X(p.d).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
  const last = cur.at(-1);
  let axes = "";
  if (!compact) {
    for (const d of [0, 30, 60, 90, 120]) axes += `<line x1="${X(d)}" x2="${X(d)}" y1="${padT}" y2="${h - padB}" class="bgrid"/><text x="${X(d)}" y="${h - 6}" class="ax" text-anchor="middle">day ${d}</text>`;
    for (const f of [.5, 1]) { const v = top / 1.08 * f; axes += `<text x="${padL - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${dv(v)}</text>`; }
  }
  const hold = D.day != null && D.day < opts.sell ? `<rect x="${X(D.day)}" y="${padT}" width="${X(opts.sell) - X(D.day)}" height="${h - padT - padB}" class="hold"/>` : "";
  return `<svg class="iband${compact ? " mini" : ""}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="${compact ? "none" : "xMidYMid meet"}" role="img" aria-label="${esc(it.n)}: usual price by league day in the last 4 leagues${cur.length ? ", with this league" : ""}">
    ${axes}${hold}<polygon points="${area}" class="b-area"/><path d="${line(pts.map(p => ({ d: p.d, v: p.med })))}" class="b-med"/>
    ${cur.length > 1 ? `<path d="${line(cur)}" class="b-cur"/>` : ""}${last ? `<circle cx="${X(last.d)}" cy="${Y(last.v)}" r="${compact ? 2.6 : 4.5}" class="b-now"/>` : ""}</svg>`;
}

function row(it) {
  const s = it.role === "early" ? it.early : it.st;
  return `<div class="lr ir" data-row="invest:${esc(it.id)}" role="button" tabindex="0" aria-label="${esc(it.n)}: open its chart">
    <span class="n">${ico(it, 30)}<span class="inm"><b class="c-${rarity(it.c)}">${esc(it.n)}</b><small>${it.ex ? "currency exchange" : "listed for sale"}</small></span></span>
    <span class="r inow" data-l="Now" data-v="${it.now ?? ""}">${it.now != null ? dv(it.now) + " div" : '<span class="mute">–</span>'}</span>
    <span class="vs" data-v="${it.stand?.diff ?? ""}">${standTag(it)}</span>
    <span class="r iusu" data-l="Usually" data-v="${s?.med ?? ""}">${pct(s?.med)}</span>
    <span class="r opt" data-v="${s?.low ?? ""}">${pct(s?.low)}</span>
    <span class="r opt" data-v="${s?.n ? s.hit : ""}">${upOf(s)}</span>
    <span class="sp opt">${bandSvg(it, { w: 150, h: 30, compact: true })}</span></div>`;
}

function group(role, title, sub) {
  const its = D.items.filter(i => i.role === role); if (!its.length) return "";
  const span = role === "early" ? "Day 3 → 30" : `Day ${D.day} → ${opts.sell}`;
  return `<section class="igrp"><h2>${title}</h2><p>${sub}</p>
  <div class="list ilist" data-sort-id="invest-${role}"><div class="lhead"><span>Item</span><span class="r">Now</span><span${gl("usual")}>Against usual today</span><span class="r"${gl("vsdiv")}>${span}</span><span class="r opt"${gl("badleague")}>Bad league</span><span class="r opt"${gl("rosein")}>Rose in</span><span class="opt"${gl("band")}>Usual path</span></div>
  ${its.map(row).join("")}</div></section>`;
}

function planBox() {
  if (D.day >= opts.sell) return `<p class="small mute">Day ${D.day} is past day ${opts.sell}: pick a later sell day.</p>`;
  const P = plan({ budget: opts.budget, items: D.items.map(it => ({ id: it.id, price: it.now, cap: it.cap, st: it.st, ceil: it.ceil })) });
  const rows = P.rows.map(r => { const it = byId(r.id); return `<li data-row="invest:${esc(it.id)}" role="button" tabindex="0">${ico(it, 26)}<span><b>${r.units} ×</b> ${nameOf(it)}<small>bad league ${pct(r.st.low)} · ${r.units === r.cap ? "as many as the market takes" : `${r.share < .01 ? "under 1" : Math.round(r.share * 100)}% of budget`}</small></span><span class="num">${dv(r.cost)} div</span></li>`; }).join("");
  return `${P.rows.length ? `<ol class="ibuy">${rows}</ol>` : `<p class="small">Nothing passes the rules for this budget: keeping your divines is the advice.</p>`}
    <div class="itot"><span>Spend ${dv(P.spent)} div, keep ${dv(P.left)} div</span>${P.rows.length ? `<span${gl("vsdiv")}>usually ${pct(P.outcome.med)}</span>` : ""}</div>
    ${P.rows.length ? `<p class="small mute">This mix, bought on day ${D.day} of past leagues and sold on day ${opts.sell}: ${pct(P.outcome.med)} in the middle case, ${pct(P.outcome.worst)} in its worst league. Ranked by how each item did in a <span${gl("badleague")}>bad league</span>.</p>` : ""}
    ${P.skipped.length ? `<details class="iskip"><summary>Why ${P.skipped.length} items are left out</summary><ul>${P.skipped.map(s => `<li>${nameOf(byId(s.id))}: ${why(s.why)}</li>`).join("")}</ul></details>` : ""}`;
}

function backtestBox() {
  if (D.day >= opts.sell) return "";
  const caps = Object.fromEntries(D.items.map(it => [it.id, it.cap]));
  const B = backtest(hist, NAMES, D.items.map(it => it.id), { budget: opts.budget, buy: D.day, sell: opts.sell, caps });
  if (!B.length) return "";
  const max = Math.max(...B.map(x => Math.abs(x.r)), .01), wins = B.filter(x => x.r > 0).length;
  return `<section class="ibt"><h2>How this advice would have done</h2>
    <p>Following this page on day ${D.day} of each of the last ${B.length} leagues with ${dv(opts.budget)} div, using only the leagues before each one, buying no more than this league's market takes, and selling on day ${opts.sell}. It beat holding divines in ${wins} of ${B.length}${B.slice(-4).reduce((a, x) => a + x.r, 0) < B.slice(0, 4).reduce((a, x) => a + x.r, 0) ? ", but by less in the newest leagues" : ""}.</p>
    <div class="btrow hd"><span>League</span><span>Against holding divines</span><span class="r">divines</span><span class="r opt">chaos</span></div>
    ${B.map(x => `<div class="btrow"><span>${esc(x.league)}</span><span class="bar0"><i class="${x.r < 0 ? "neg" : ""}" style="width:${(Math.abs(x.r) / max * 100).toFixed(1)}%"></i></span><span class="r">${pct(x.r)}</span><span class="r opt">${pct(x.rc)}</span></div>`).join("")}
  </section>`;
}

const TAB = {
  id: "invest",
  label: "Investments",
  render() {
    if (failed) return `<p class="note">Could not load past-league prices (${esc(failed)}).</p>`;
    if (!hist) return `<div class="fmain"><p class="mute" style="padding:24px 0">Loading past leagues…</p></div>`;
    if (!D || D.key !== state.snap.t + "|" + opts.sell) D = compute(D?.extra);
    if (D.day == null) return `<p class="note">This league's start date is not known yet (LEAGUE_START in js/config.js), so league days can't be counted.</p>`;
    const holds = D.items.filter(i => i.role === "hold"), above = holds.filter(i => i.stand && i.stand.diff > .25).length;
    return `<div class="fmain invest">
    <p class="iverdict">Day ${D.day} of ${esc(state.snap.league)}. ${above} of the ${holds.length} items people hold through a league already cost well over their usual day-${D.day} price.
      <span>Every return here is <span${gl("vsdiv")}>against holding divines</span>: 0% means you'd have done as well keeping your divines. History is the last ${NAMES.length} leagues (${NAMES[0]} to ${NAMES.at(-1)}); the <span${gl("usual")}>usual price</span> uses the last 4. Click an item for its chart.</span></p>
    <div class="ilay"><div>
      ${group("hold", "Hold through the league", `Usually rise into the second half of a league. "Usually" and "Bad league" are for buying today and selling on day ${opts.sell}.`)}
      ${group("early", "Buy early only", "Worth it bought in the first days and sold by about day 40. Late buyers usually lose.")}
      ${group("sell", "Sell early", "Usually worth most in the first weeks, then lose value against divines. If you have one, history says sell.")}
    </div>
    <aside class="iside"><div class="ibox"><h2>What to buy</h2>
      <div class="iask"><label for="ibud">I have</label><span class="money"><input id="ibud" type="text" value="${opts.budget}" inputmode="numeric" autocomplete="off" aria-label="Budget in divines"> div</span>
        <span>Sell on</span><span class="chips" role="group" aria-label="Sell day">${SELLS.map(d => `<button type="button" class="chip" data-sell="${d}" aria-pressed="${d === opts.sell}"${d <= D.day ? " disabled" : ""}>day ${d}</button>`).join("")}</span></div>
      <div id="iplan">${planBox()}</div></div></aside></div>
    <div id="ibt">${backtestBox()}</div>
    <p class="small mute icredit">Past leagues: <a href="https://poe.ninja/poe1/data" target="_blank" rel="noopener">poe.ninja data dumps</a>, used under <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a> (daily prices, cleaned and turned into divines; the result is shared under the same licence). Prices are what sellers asked, not sales. In-game currency only: this is not real-money advice.</p></div>`;
  },
  mount(root) {
    ensure(root);
    if (!hist || !D || D.day == null) return;
    // Older data without the watched uniques in latest.json's "boss" rows: fall back to extra.json once.
    if (!D.extra && D.items.some(i => !i.row && !EX.includes(i.c))) {
      loadExtra().then(x => { D = { ...compute(x), extra: x }; if (root.isConnected && state.tab === "invest") { root.innerHTML = this.render(); this.mount(root); } }).catch(() => {});
      D.extra = { cats: {} };
    }
    const redo = () => { root.querySelector("#iplan").innerHTML = planBox(); root.querySelector("#ibt").innerHTML = backtestBox(); wireRows(root); wirePlan(root); };
    const bud = root.querySelector("#ibud");
    bud.addEventListener("input", () => { const v = Number(bud.value.replace(/[^\d.]/g, "")); if (v > 0 && v < 1e6) { opts.budget = v; store("invest.budget", v); redo(); } });
    root.querySelectorAll("[data-sell]").forEach(b => b.addEventListener("click", () => {
      opts.sell = Number(b.dataset.sell); store("invest.sell", opts.sell);
      root.innerHTML = this.render(); this.mount(root); refreshDetail();
    }));
    wireRows(root); wirePlan(root);
  },
};

function wirePlan(root) {
  root.querySelectorAll("[data-row^='invest:']").forEach(el => { if (el.dataset.iw) return; el.dataset.iw = 1; el.addEventListener("click", () => openPanel("invest", el.dataset.row.slice(7))); });
}

/** This league's daily path for the drawer chart: the last hourly pull of each date (cached; uniques
 *  and gems have hourly history only from the Investments fetch change on). */
async function loadPaths() {
  if (pathsFor === state.snap.t) return paths;
  const idx = state.index?.snapshots || [], last = {};
  for (const k of idx) last[k.slice(0, 10)] = k;
  const snaps = await Promise.all(Object.values(last).map(k => loadSnapshot(state.snap.slug, k).catch(() => null)));
  paths = {}; pathsFor = state.snap.t;
  for (const w of WATCH) paths[w.id] = snaps.filter(Boolean).map(s => s.p[w.live] && { d: leagueDay(s.t, D.start) + new Date(s.t).getUTCHours() / 24, v: s.p[w.live][0] / s.div }).filter(Boolean);
  return paths;
}

function detail(it, path) {
  const s = it.role === "early" ? it.early : it.st, span = it.role === "early" ? "Day 3 → 30" : `Day ${D.day} → ${opts.sell}`;
  const st = it.stand;
  return `<div class="detail idet">
    ${st ? `<p class="ilead">${esc(it.n)} costs ${dv(it.now)} div on day ${D.day}. In the last 4 leagues it cost ${dv(st.usual)} div on this day, so it is ${st.diff >= 1 ? (st.diff + 1).toFixed(1) + " times" : Math.abs(st.diff) <= .015 ? "right at" : Math.round(Math.abs(st.diff) * 100) + "% " + (st.diff > 0 ? "over" : "under")} its usual price.</p>` : it.now == null ? `<p class="ilead">No price this league yet.</p>` : ""}
    ${bandSvg(it, { path })}
    <div class="ilegend"><span><i class="l-area"></i>last 4 leagues, lowest to highest</span><span><i class="l-med"></i>their middle</span><span><i class="l-cur"></i>this league</span>${D.day < opts.sell ? `<span><i class="l-hold"></i>day ${D.day} to day ${opts.sell}</span>` : ""}</div>
    <div class="pstats">
      <div><small${gl("vsdiv")}>${span}, usually</small>${pct(s?.med)}</div>
      <div><small${gl("badleague")}>In a bad league</small>${pct(s?.low)}</div>
      <div><small>Worst league</small>${pct(s?.worst)}</div>
      <div><small${gl("rosein")}>Rose in</small><b>${upOf(s)}</b><span class="mute small"> leagues</span></div>
      <div><small>Same, in chaos</small>${pct(s?.medC)}</div>
      <div><small>Usual peak</small><b>${s?.peak != null ? "day " + s.peak : "–"}</b></div>
      <div><small${gl("ceiling")}>Highest day-${opts.sell} price, last 4</small><b>${it.ceil != null ? dv(it.ceil) + " div" : "–"}</b></div>
      <div><small>Price now</small><b>${it.row ? dv(it.now) + " div" : "–"}</b>${it.row ? `<span class="mute small"> ${Math.round(it.row.p).toLocaleString("en-US")}c</span>` : ""}</div>
      <div><small>${it.ex ? "Traded now" : "Listed now"}</small><b>${it.row ? (it.ex ? Math.round(it.row.v).toLocaleString("en-US") + "c" : it.row.v) : "–"}</b></div>
    </div>
    ${s?.trades?.length ? `<h4 class="sub">League by league</h4><div class="tbl"><table><thead><tr><th>League</th><th>${it.role === "early" ? "Day 3" : "Day " + D.day}</th><th>Day ${it.role === "early" ? 30 : opts.sell}</th><th>In divines</th><th>In chaos</th></tr></thead><tbody>${s.trades.map(t => `<tr><td style="text-align:left">${esc(t.league)}</td><td>${dv(t.buy)} div</td><td>${dv(t.sell)} div</td><td>${pct(t.rd)}</td><td>${pct(t.rc)}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${(it.notes || []).map(n => `<p class="small mute">${esc(n)}</p>`).join("")}
  </div>`;
}

registerPanel("invest", {
  title: id => WATCH.find(w => w.id === id)?.n || id,
  exists: id => !!D && WATCH.some(w => w.id === id),
  render(id) {
    const it = byId(id), path = pathsFor === state.snap.t ? paths[id] || [] : [];
    return {
      head: `<div class="pt">${ico(it, 44)}<div><h2 id="ptitle">${nameOf(it)}</h2><p class="small mute">${{ hold: "Hold through the league", early: "Buy early only", sell: "Sell early" }[it.role]} · ${it.now != null ? dv(it.now) + " div now" : "no price yet"}</p></div></div>`,
      html: detail(it, path),
    };
  },
  mount() { if (pathsFor !== state.snap.t) loadPaths().then(() => refreshDetail()).catch(() => {}); },
});

export default TAB;
