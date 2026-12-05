// Farms tab: the best 3 as cards, each with a one-line plain-English reason, then every farm in a compact
// ranked list. Clicking a farm opens its detail (chart, drops) in the drawer (js/detail.js); on wide screens
// the drawer is non-modal, so another farm swaps it and ↑/↓ walk the list while it is open.
import { FARMS } from "../config.js";
import { state } from "../state.js";
import { basket } from "../metrics.js";
import { longH } from "../timeline.js";
import { esc, pct, price, spark, icon, itemName } from "../ui.js";
import { wireRows } from "../detail.js";
import { gl } from "../glossary.js";

/** What the farms are ranked by, in words. */
const sortName = k => k === "score" ? "trend" : "last " + state.tl.labels[k];
const UNIT = { rel: "vs the market", div: "in divines", c: "in chaos" };

/** The farm's most valuable priced drops (liquid ones first), for the icon clusters. */
function topDrops(r, n) {
  const pool = r.used.length ? r.used : r.items;
  return [...pool].sort((a, b) => b.it.p - a.it.p).slice(0, n);
}

/** One plain sentence: the drop that moved the farm most, and how many of its drops went the same way. */
function reason(r) {
  if (!r.used.length) return "";
  const up = r.long >= 0, d = up ? 1 : -1;
  const lead = [...r.used].sort((a, b) => d * (b.w * b.ch.long - a.w * a.ch.long))[0];
  const n = r.used.filter(x => up ? x.ch.long > .015 : x.ch.long < -.015).length;
  const ch = Math.round(Math.abs(lead.ch.long) * 100);
  return `${itemName(lead.c, lead.it)} ${lead.ch.long >= 0 ? "up" : "down"} ${ch >= 200 ? "over 200" : ch}% ${UNIT[state.unit]} over ${longH(state.tl.W)}`
    + ` · ${n} of ${r.used.length} drops ${up ? "rising" : "falling"}`;
}

function hero({ f, r }, i, key) {
  const top = topDrops(r, 4), L = state.tl.labels;
  return `<article class="hc" data-farm="${esc(f.name)}" data-row="${esc(f.name)}" role="button" tabindex="0" aria-label="${esc(f.name)}: open its chart"><div class="glow"></div>
  <div class="top"><div><div class="rk">NO. ${i + 1}</div><h3>${esc(f.name)}</h3></div></div>
  <div class="mid"><div class="cluster">${top.map(t => `<span title="${esc(t.it.n)} · ${price(t.it.p)}">${icon(t.it, t.c, 48)}</span>`).join("")}</div>
    <div class="big">${pct(r[key])}<small${gl(key === "score" ? "momentum" : key)}>${sortName(key)}${state.unit === "rel" ? ", vs market" : ""}${r.since != null ? ` · since then ${pct(r.since)}` : ""}</small></div></div>
  <p class="why">${reason(r)}</p>
  ${spark(r.idx, f.name + " drop value", 300, 40, r.long, true)}
  <div class="trio"><div><small>Last ${L.short}</small>${pct(r.short)}</div><div><small>Last ${L.mid}</small>${pct(r.mid)}</div><div><small>Last ${L.long}</small>${pct(r.long)}</div></div></article>`;
}

function row({ f, r }, i, since) {
  const L = state.tl.labels, top = topDrops(r, 1)[0];
  return `<div class="lr" data-farm="${esc(f.name)}" data-row="${esc(f.name)}" role="button" tabindex="0">
    <span class="k">${i + 1}</span>
    <span class="n"><span class="stk">${topDrops(r, 3).map(t => icon(t.it, t.c, 34)).join("")}</span><b title="${esc(f.name)}">${esc(f.name)}</b>${r.used.length < 3 ? '<span class="warn few" data-gl="few" tabindex="0">few items</span>' : ""}</span>
    <span class="td opt" data-v="${top ? top.it.p : ""}">${top ? `${icon(top.it, top.c, 22)}<span class="tdn">${itemName(top.c, top.it)}</span><span class="tdp">${price(top.it.p)}</span>` : '<span class="mute">–</span>'}</span>
    <span class="sp">${spark(r.idx, f.name + " drop value", 180, 30, r.long, true)}</span>
    <span class="d1 r" data-l="${L.short}">${pct(r.short)}</span><span class="d3 r" data-l="${L.mid}">${pct(r.mid)}</span><span class="d7 r" data-l="${L.long}">${pct(r.long)}</span>
    ${since ? `<span class="ds r" data-l="Since then">${r.since != null ? pct(r.since) : '<span class="mute">–</span>'}</span>` : ""}</div>`;
}

export default {
  id: "farms",
  label: "Farms",
  render() {
    const key = state.sort, L = state.tl.labels, since = state.compare != null;
    const all = FARMS.map(f => ({ f, r: basket(f) }));
    const rows = all.filter(x => !x.r.empty).sort((a, b) => b.r[key] - a.r[key]);
    const missing = all.filter(x => x.r.empty).map(x => x.f.name);
    const vs = state.unit === "rel" ? `<span${gl("rel")}>vs the market</span>` : UNIT[state.unit];
    return `<div class="fmain farms">  <div class="eyebrow">Best farms right now <span class="mute">ranked by <span${gl(key === "score" ? "momentum" : key)}>${sortName(key)}</span>, ${vs}</span></div>
  <div class="top3">${rows.slice(0, 3).map((x, i) => hero(x, i, key)).join("")}</div>
  <div class="eyebrow">Every farm <span class="mute">${rows.length} farms · changes ${vs}</span><span class="kbd">click a farm for its chart · <kbd>↑</kbd> <kbd>↓</kbd> next farm</span></div>
  <div class="list flist${since ? " since" : ""}"><div class="lhead"><span>#</span><span>Farm</span><span class="opt" data-tip="The farm's most valuable drop and its price now">Top drop</span><span${gl("value")}>Chart, ${L.long}</span><span class="r"${gl("short")}>Last ${L.short}</span><span class="r"${gl("mid")}>Last ${L.mid}</span><span class="r"${gl("long")}>Last ${L.long}</span>${since ? `<span class="r"${gl("since")}>Since then</span>` : ""}</div>
  ${rows.map((x, i) => row(x, i, since)).join("")}</div>
  <p class="lead">Ranked by how the value of each farm's drops has moved over the last ${longH(state.tl.W)}. ${state.unit === "rel" ? "0% means the farm moved like the typical item, so +10% beat the market by about that much. " : ""}It tracks prices, <span${gl("profit")}>not profit per hour</span>. Pick a farm to see its chart and which items count.</p>
  ${missing.length ? `<p class="small mute missing">No usable price history right now: ${missing.map(esc).join(", ")}.</p>` : ""}</div>`;
  },
  mount(root) { wireRows(root); },   // no docked pane: a farm opens the detail drawer on click
};
