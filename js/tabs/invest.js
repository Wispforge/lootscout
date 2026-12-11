// Investments: how watched items usually move through a league, and where this league stands.
// Model in js/invest.js, watch list in js/investdata.js.
import { state, G, M } from "../state.js";
import { WATCH, INVEST_LEAGUES } from "../investdata.js";
import { WATCH2, INVEST_LEAGUES2 } from "../investdata2.js";
import { leagueDay, summary, standing, ceiling, band } from "../invest.js";
import { loadExtra, loadSnapshot } from "../data.js";
import { esc, pct, icon, rarity } from "../ui.js";
import { registerPanel, openPanel, wireRows, refreshDetail } from "../detail.js";
import { gl } from "../glossary.js";

/** What differs per game. recent: the leagues the "usual price" comes from, the last 4 (prices drift up league by
 *  league). sells: the sell days the returns are for (see compute); PoE2's past leagues are shorter, so it sells earlier. */
const setup = (leagues, watch, sells, maxd) => {
  const names = leagues.map(l => l.name);
  return { names, recent: names.slice(-4), watch, sells, maxd, sell: sells[0], hist: null, loading: null, failed: null };
};
const SETUP = { poe1: setup(INVEST_LEAGUES, WATCH, [90, 120], 140), poe2: setup(INVEST_LEAGUES2, WATCH2, [60, 90], 100) };
const poe2 = () => state.game === "poe2";
const C = () => SETUP[state.game];
const isEx = c => G().EX.includes(c);
const keyOf = () => state.game + "|" + state.snap.t;

let D = null, paths = null, pathsFor = null;

/** Lazy: history.json (~80 KB gzipped) on first visit. Watched uniques/gems come from latest.json's
 *  "boss" rows; only if one is missing there (older data) is extra.json (several MB) fetched. */
function ensure(root) {
  const c = C(), dataRoot = poe2() ? "data/poe2/" : "data/";   // not G().root: local test prices still use the real past leagues
  if (c.hist || c.loading) return;
  c.loading = fetch(dataRoot + "invest/history.json").then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(h => { c.hist = h; }).catch(e => { c.failed = e.message; }).finally(() => { c.loading = null; if (C() === c && state.snap && state.tl && root.isConnected && state.tab === "invest") { root.innerHTML = TAB.render(); TAB.mount(root); } });
}

function rowOf(c, id, extra) {
  for (const src of [state.snap.cats, state.snap.boss || {}, extra?.cats || {}]) { const x = src[c]?.find(r => r.id === id); if (x) return x; }
  return null;
}

/** Everything the page shows, computed once per price pull. The sell day is the first one at least two weeks off. */
function compute(extra) {
  const { hist, names, recent, sells, maxd } = C();
  const start = G().LEAGUE_START[state.snap.slug] || (poe2() && state.index?.snapshots?.[0] ? state.index.snapshots[0].slice(0, 10) : null);   // PoE2 without a known start: our first pull
  const day = start ? Math.max(0, leagueDay(state.snap.t, start)) : null, div = state.snap.div;
  const sell = C().sell = sells.find(d => d - (day ?? 0) >= 14) ?? sells.at(-1);
  const items = C().watch.map(w => {
    const [c, id] = w.live.split("|"), row = rowOf(c, id, extra), ex = isEx(c);
    const now = row ? row.p / div : null;
    return { ...w, c, row, now, ex,
      st: day != null && day < sell ? summary(hist, w.id, names, day, sell) : null,
      early: summary(hist, w.id, names, 3, 30),
      stand: now != null && day != null ? standing(hist, w.id, recent, day, now) : null,
      ceil: ceiling(hist, w.id, names, sell),
      bandAbs: band(hist, w.id, recent, { mode: "abs", days: maxd }) };
  });
  return { key: keyOf(), day, items, start };
}

const dv = x => x == null ? "–" : x >= 100 ? Math.round(x).toLocaleString("en-US") : x >= 10 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toFixed(2);
const nameOf = it => `<span class="c-${rarity(it.c)}">${esc(it.n)}</span>`;
const ico = (it, s) => icon(it.row || {}, it.c, s);
const upOf = s => s?.n ? `${Math.round(s.hit * s.n)} of ${s.n}` : "–";
const byId = id => D.items.find(i => i.id === id);

/** "2.1× usual" / "+40% vs usual" tag against the usual price on this league day (last 4 leagues). */
function standTag(it) {
  if (!it.stand) return `<span class="vtag stale"${gl("usual")}>${it.now == null ? "no price yet" : "no usual price"}</span>`;
  const d = it.stand.diff, txt = d >= 1 ? `${(d + 1).toFixed(1)}× usual` : `${d > 0 ? "+" : "−"}${Math.abs(Math.round(d * 100))}% vs usual`;
  if (it.now >= (it.ceil ?? Infinity)) return `<span class="vtag hot"${gl("ceiling")} tabindex="0">past its day-${C().sell} high</span>`;
  return `<span class="vtag${d > .25 ? " hot" : d < -.15 ? " cool" : ""}"${gl("usual")} tabindex="0">${Math.abs(d) <= .15 ? "about usual" : txt}</span>`;
}

/** Band chart: the last 4 leagues' lowest-to-highest price by league day, their middle (dashed), this league on top. */
function bandSvg(it, { w = 640, h = 220, compact = false, path = [] } = {}) {
  const pts = it.bandAbs.map((x, d) => x && { d, ...x }).filter(Boolean);
  if (!pts.length) return compact ? "" : `<p class="small mute">Not enough history for a chart.</p>`;
  const cur = [...path]; if (it.now != null && D.day != null) cur.push({ d: D.day + new Date(state.snap.t).getUTCHours() / 24, v: it.now });
  const padL = compact ? 2 : 44, padR = compact ? 2 : 12, padT = compact ? 3 : 10, padB = compact ? 3 : 24;
  const top = Math.max(...pts.map(p => p.max), ...cur.map(p => p.v)) * 1.08;
  const X = d => padL + (w - padL - padR) * d / C().maxd, Y = v => padT + (h - padT - padB) * (1 - v / top);
  const area = pts.map(p => `${X(p.d).toFixed(1)},${Y(p.max).toFixed(1)}`).join(" ") + " " + [...pts].reverse().map(p => `${X(p.d).toFixed(1)},${Y(p.min).toFixed(1)}`).join(" ");
  const line = a => a.map((p, i) => `${i ? "L" : "M"}${X(p.d).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
  const last = cur.at(-1);
  let axes = "";
  if (!compact) {
    for (const d of [0, 30, 60, 90, 120]) axes += `<line x1="${X(d)}" x2="${X(d)}" y1="${padT}" y2="${h - padB}" class="bgrid"/><text x="${X(d)}" y="${h - 6}" class="ax" text-anchor="middle">day ${d}</text>`;
    for (const f of [.5, 1]) { const v = top / 1.08 * f; axes += `<text x="${padL - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${dv(v)}</text>`; }
  }
  const hold = D.day != null && D.day < C().sell ? `<rect x="${X(D.day)}" y="${padT}" width="${X(C().sell) - X(D.day)}" height="${h - padT - padB}" class="hold"/>` : "";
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
    <span class="sp opt">${bandSvg(it, { w: 240, h: 30, compact: true })}</span></div>`;
}

function group(role, title, sub) {
  const its = D.items.filter(i => i.role === role); if (!its.length) return "";
  const span = role === "early" ? "Day 3 → 30" : `Day ${D.day} → ${C().sell}`;
  return `<section class="igrp"><h2>${title}</h2><p>${sub}</p>
  <div class="list ilist" data-sort-id="invest-${role}"><div class="lhead"><span>Item</span><span class="r">Now</span><span${gl("usual")}>Against usual today</span><span class="r"${gl("vsdiv")}>${span}</span><span class="r opt"${gl("badleague")}>Bad league</span><span class="r opt"${gl("rosein")}>Rose in</span><span class="opt"${gl("band")}>Usual path</span></div>
  ${its.map(row).join("")}</div></section>`;
}

const TAB = {
  id: "invest",
  label: "Investments",
  render() {
    if (C().failed) return `<p class="note">Could not load past-league prices (${esc(C().failed)}).</p>`;
    if (!C().hist) return `<div class="fmain"><p class="mute" style="padding:24px 0">Loading past leagues…</p></div>`;
    if (!D || D.key !== keyOf()) D = compute(poe2() ? null : D?.extra);
    if (D.day == null) return `<p class="note">This league's start date is not known yet (LEAGUE_START in js/games.js), so league days can't be counted.</p>`;
    return `<div class="fmain invest">
    ${poe2() ? `<p class="lead">Based on only <b>${C().names.length} past leagues</b> (one of them a short event), so treat this as a hint. As a check, items were picked from all leagues but one and tried on that one: about 8 in 10 rose, against 7 in 10 for any item. The huge early gains start from tiny launch prices with few for sale, and 1.0 changed a lot.</p>` : ""}
    
      ${group("hold", "Hold through the league", `Usually rise into the second half of a league. "Usually" and "Bad league" are for buying today and selling on day ${C().sell}.`)}
      ${group("early", "Buy early only", "Worth it bought in the first days and sold by about day 40. Late buyers usually lose.")}
      ${group("sell", "Sell early", "Usually worth most in the first weeks, then lose value against divines. If you have one, history says sell.")}
    <p class="small mute icredit">${poe2() ? `Past leagues: daily currency-exchange prices from <a href="https://poe.ninja/poe2" target="_blank" rel="noopener">poe.ninja</a>, turned into divines. In-game currency only: this is not real-money advice.</p></div>` : `Past leagues: <a href="https://poe.ninja/poe1/data" target="_blank" rel="noopener">poe.ninja data dumps</a>, used under <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a> (daily prices, cleaned and turned into divines; the result is shared under the same licence). Prices are what sellers asked, not sales. In-game currency only: this is not real-money advice.</p></div>`}`;
  },
  mount(root) {
    ensure(root);
    if (!C().hist || !D || D.day == null) return;
    // Older data without the watched uniques in latest.json's "boss" rows: fall back to extra.json once.
    if (!poe2() && !D.extra && D.items.some(i => !i.row && !isEx(i.c))) {
      loadExtra().then(x => { D = { ...compute(x), extra: x }; if (root.isConnected && state.tab === "invest") { root.innerHTML = this.render(); this.mount(root); } }).catch(() => {});
      D.extra = { cats: {} };
    }
    wireRows(root); wireOpen(root);
  },
};

function wireOpen(root) {
  root.querySelectorAll("[data-row^='invest:']").forEach(el => { if (el.dataset.iw) return; el.dataset.iw = 1; el.addEventListener("click", () => openPanel("invest", el.dataset.row.slice(7))); });
}

/** This league's daily path for the drawer chart: the last hourly pull of each date (cached; uniques
 *  and gems have hourly history only from the Investments fetch change on). */
async function loadPaths() {
  if (pathsFor === keyOf()) return paths;
  const idx = state.index?.snapshots || [], last = {}, key = keyOf();
  for (const k of idx) last[k.slice(0, 10)] = k;
  const snaps = await Promise.all(Object.values(last).map(k => loadSnapshot(state.snap.slug, k).catch(() => null)));
  paths = {}; pathsFor = key;
  for (const w of C().watch) paths[w.id] = snaps.filter(Boolean).map(s => s.p[w.live] && { d: leagueDay(s.t, D.start) + new Date(s.t).getUTCHours() / 24, v: s.p[w.live][0] / s.div }).filter(Boolean);
  return paths;
}

function detail(it, path) {
  const s = it.role === "early" ? it.early : it.st, span = it.role === "early" ? "Day 3 → 30" : `Day ${D.day} → ${C().sell}`;
  const st = it.stand;
  return `<div class="detail idet">
    ${st ? `<p class="ilead">${esc(it.n)} costs ${dv(it.now)} div on day ${D.day}. In the last 4 leagues it cost ${dv(st.usual)} div on this day, so it is ${st.diff >= 1 ? (st.diff + 1).toFixed(1) + " times" : Math.abs(st.diff) <= .015 ? "right at" : Math.round(Math.abs(st.diff) * 100) + "% " + (st.diff > 0 ? "over" : "under")} its usual price.</p>` : it.now == null ? `<p class="ilead">No price this league yet.</p>` : ""}
    ${bandSvg(it, { path })}
    <div class="ilegend"><span><i class="l-area"></i>last 4 leagues, lowest to highest</span><span><i class="l-med"></i>their middle</span><span><i class="l-cur"></i>this league</span>${D.day < C().sell ? `<span><i class="l-hold"></i>day ${D.day} to day ${C().sell}</span>` : ""}</div>
    <div class="pstats">
      <div><small${gl("vsdiv")}>${span}, usually</small>${pct(s?.med)}</div>
      <div><small${gl("badleague")}>In a bad league</small>${pct(s?.low)}</div>
      <div><small>Worst league</small>${pct(s?.worst)}</div>
      <div><small${gl("rosein")}>Rose in</small><b>${upOf(s)}</b><span class="mute small"> leagues</span></div>
      <div><small>Same, in ${M().name}</small>${pct(s?.medC)}</div>
      <div><small>Usual peak</small><b>${s?.peak != null ? "day " + s.peak : "–"}</b></div>
      <div><small${gl("ceiling")}>Highest day-${C().sell} price, last 4</small><b>${it.ceil != null ? dv(it.ceil) + " div" : "–"}</b></div>
      <div><small>Price now</small><b>${it.row ? dv(it.now) + " div" : "–"}</b>${it.row ? `<span class="mute small"> ${M().base(it.row.p)}</span>` : ""}</div>
      <div><small>${it.ex ? "Traded now" : "Listed now"}</small><b>${it.row ? (it.ex ? M().base(it.row.v) : it.row.v) : "–"}</b></div>
    </div>
    ${s?.trades?.length ? `<h4 class="sub">League by league</h4><div class="tbl"><table><thead><tr><th>League</th><th>${it.role === "early" ? "Day 3" : "Day " + D.day}</th><th>Day ${it.role === "early" ? 30 : C().sell}</th><th>In divines</th><th>In ${M().name}</th></tr></thead><tbody>${s.trades.map(t => `<tr><td style="text-align:left">${esc(t.league)}</td><td>${dv(t.buy)} div</td><td>${dv(t.sell)} div</td><td>${pct(t.rd)}</td><td>${pct(t.rc)}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${(it.notes || []).map(n => `<p class="small mute">${esc(n)}</p>`).join("")}
  </div>`;
}

registerPanel("invest", {
  title: id => C().watch.find(w => w.id === id)?.n || id,
  exists: id => !!D && C().watch.some(w => w.id === id),
  render(id) {
    const it = byId(id), path = pathsFor === keyOf() ? paths[id] || [] : [];
    return {
      head: `<div class="pt">${ico(it, 44)}<div><h2 id="ptitle">${nameOf(it)}</h2><p class="small mute">${{ hold: "Hold through the league", early: "Buy early only", sell: "Sell early" }[it.role]} · ${it.now != null ? dv(it.now) + " div now" : "no price yet"}</p></div></div>`,
      html: detail(it, path),
    };
  },
  mount() { if (pathsFor !== keyOf()) loadPaths().then(() => refreshDetail()).catch(() => {}); },
});

export default TAB;
