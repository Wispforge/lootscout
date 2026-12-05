// Detail panel for one item or one farm: price chart over the chosen window with a hover/touch/keyboard
// crosshair, a chaos/divine toggle and volume (or listings) underneath. Opened from any element with
// data-item="Category|id" or data-farm="Farm name" (wired in app.js). It shows as a drawer (bottom sheet on
// phones), or, when a tab docks it with setDock(el) and the screen is wide, inside that element instead
// (the Farms tab's right-hand pane), where it stays open and has no close button.
import { state } from "./state.js";
import { FARMS, LABEL } from "./config.js";
import { basket, adjusted, changes, supply, isStash, liquid, byId, divSeries, find } from "./metrics.js";
import { priceSeries, volSeries, agoText, fmtTime, longH } from "./timeline.js";
import { $, esc, pct, num, price, amt, icon, itemName, itemRows, supplyPct, tightTag } from "./ui.js";
import { gl } from "./glossary.js";

let cur = null, back = null, cunit = "c", lastFocus = null, chartData = null;
let where = null;                                       // "drawer" | "dock" | null: where `cur` is showing
let dock = null, dockFallback = null, dockKey = null;
const dockSel = new Map();   // per tab: what its dock showed last, kept across re-renders and tab switches
const DOCK_MQ = matchMedia("(min-width:1101px)");
const docked = () => !!dock && dock.isConnected && DOCK_MQ.matches;
const host = () => where === "dock" ? dock : $("pbody");

/** Other kinds of detail a tab can show in the same drawer (e.g. a boss): type → {title(id), exists(id),
 *  render(id) → {head, html}, mount?(el)}. Their rows use data-row="<type>:<id>". */
const PANELS = {};
export const registerPanel = (type, p) => { PANELS[type] = p; };
/** `from`: the farm or panel the item was opened from (shown as a back link). */
export function openItem(c, id, from) { back = from || null; cur = { type: "item", c, id }; show(); }
export function openFarm(name) { back = null; cur = { type: "farm", name }; show(); }
export function openPanel(type, id) { back = null; cur = { type, id }; show(); }
function hideDrawer() {
  $("panel").hidden = $("scrim").hidden = true;
  $("pbody").innerHTML = "";
  document.body.classList.remove("panel-open");
  for (const e of rows()) { e.classList.remove("sel"); e.removeAttribute("aria-current"); }
}
/** On wide screens the drawer is non-modal: no backdrop, the page keeps scrolling, rows stay clickable
 *  (another row swaps the drawer's content), and a click anywhere else closes it. */
const lightDrawer = () => where === "drawer" && DOCK_MQ.matches;
export function closeDetail() {
  if (where !== "drawer") return;
  cur = back = where = null;
  hideDrawer();
  lastFocus?.focus?.();
}
/** Re-draw if open (window, unit or prices changed). */
export function refreshDetail() { if (cur) render(); }

/** A row's target: "Category|id" is an item, anything else a farm name. */
const target = s => {
  const p = /^(\w+):(.*)$/.exec(s); if (p && PANELS[p[1]]) return { type: p[1], id: p[2] };
  const i = s.indexOf("|"); return i < 0 ? { type: "farm", name: s } : { type: "item", c: s.slice(0, i), id: s.slice(i + 1) };
};
const exists = t => t.type === "farm" ? FARMS.some(f => f.name === t.name) : t.type === "item" ? !!byId(t.c, t.id) : !!PANELS[t.type]?.exists(t.id);
const keyOf = t => t.type === "farm" ? t.name : t.type === "item" ? t.c + "|" + t.id : t.type + ":" + t.id;
const titleOf = t => t.type === "farm" ? t.name : t.type === "item" ? byId(t.c, t.id)?.n || t.id : PANELS[t.type]?.title(t.id) || t.id;

/** Show the detail inside `el` on wide screens (null: drawer only). `key` names the tab, so each tab's dock
 *  shows what it showed last; else `fallback` ("Category|id" for an item, or a farm name). */
export function setDock(el, fallback, key = state.tab) {
  dock = el; dockFallback = fallback || null; dockKey = key;
  if (where === "dock") cur = back = where = null;
  if (!docked()) return;
  if (where === "drawer") { hideDrawer(); dockSel.set(key, { cur, back }); }   // the drawer's farm or item moves into the dock
  const last = dockSel.get(key);
  const keep = last && exists(last.cur) ? last : dockFallback && { cur: target(dockFallback), back: null };
  if (!keep) return;
  ({ cur, back } = keep);
  where = "dock";
  render();
}
/** Crossing the dock breakpoint: drawer → dock when it gets wide, dock → nothing when it gets narrow. */
function syncDock() {
  if (docked() && where !== "dock") setDock(dock, dockFallback, dockKey);
  else if (!docked() && where === "dock") { cur = back = where = null; if (dock) dock.innerHTML = ""; }
}
DOCK_MQ.addEventListener("change", syncDock);

/** Rows a tab lists (`data-row` = "Category|id" or farm name), outside the dock itself. */
const rows = () => [...document.querySelectorAll("#view [data-row]")].filter(e => !dock?.contains(e));
const curKey = () => keyOf(back || cur);
/** Mark the row the dock shows. */
function markRows() {
  const k = curKey();
  for (const e of rows()) { const on = e.dataset.row === k; e.classList.toggle("sel", on); if (!e.classList.contains("hc")) e.setAttribute("aria-current", on ? "true" : "false"); }
}
/** ↑/↓ walk the tab's list while the detail is docked, or open in the wide (non-modal) drawer
 *  (not while typing, in a select, or on the chart). */
addEventListener("keydown", ev => {
  if (!/^Arrow(Up|Down)$/.test(ev.key) || ev.altKey || ev.ctrlKey || ev.metaKey || !((where === "dock" && docked()) || lightDrawer())) return;
  if (ev.target.closest?.("input,select,textarea,.pchart") || (where === "dock" && ev.target.closest?.(".panel"))) return;
  const list = rows().filter(e => !e.classList.contains("hc") && e.offsetParent);
  if (!list.length) return;
  const at = list.findIndex(e => e.classList.contains("sel"));
  const i = Math.max(0, Math.min(list.length - 1, at + (ev.key === "ArrowDown" ? 1 : -1)));
  ev.preventDefault();
  const k = list[i].dataset.row; cur = target(k); back = null; show();
  list[i].scrollIntoView({ block: "nearest" });
});
/** Make `data-row` elements under `el` focusable and openable by keyboard, and mark the docked one
 *  (call again after a tab redraws part of its list). */
export function wireRows(el) {
  el.querySelectorAll("[data-row]").forEach(e => {
    if (e.dataset.wired) return;
    e.dataset.wired = 1;
    if (!e.hasAttribute("tabindex")) e.tabIndex = 0;
    e.addEventListener("keydown", ev => { if (ev.target === e && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); e.click(); } });
  });
  if (where === "dock" && cur) markRows();
}
/** A tab's two-pane wrapper: its content left, the docked detail right (hidden below 1101 px). */
export const splitView = (main, label = "Selected") => `<div class="split"><div class="fmain">${main}</div><aside class="side" id="dside" aria-label="${esc(label)}" aria-live="polite"></aside></div>`;
/** Call in a split tab's mount: docks the detail and makes Enter/Space open a focused row. */
export function mountSplit(root) {
  wireRows(root);
  const first = [...root.querySelectorAll("[data-row]")].find(e => !e.classList.contains("hc")) || root.querySelector("[data-row]");
  setDock(root.querySelector("#dside"), first?.dataset.row);
}

/** "2× Legion Thread (+4% in 10h)" and their total, for farms with an entry item. */
function entry(inputs) {
  let sum = 0; const parts = [];
  for (const [c, n, q] of inputs) {
    const it = find(c, n); if (!it) return null;
    sum += it.p * q; const s = adjusted(c, it);
    parts.push(`${q}× ${itemName(c, it)} (${s ? pct(changes(s).short) + " in " + state.tl.labels.short : "no history"})`);
  }
  return { sum, text: parts.join(", ") };
}

function show() {
  if (docked()) {
    where = "dock";
    render();
    dock.scrollTop = 0;
    if (dock.getBoundingClientRect().top < 0) dock.scrollIntoView({ block: "start" });
    return;
  }
  const opening = $("panel").hidden;
  if (opening) lastFocus = document.activeElement;
  where = "drawer";
  const light = DOCK_MQ.matches;
  $("panel").hidden = false;
  $("scrim").hidden = light;
  document.body.classList.toggle("panel-open", !light);
  render();
  $("panel").scrollTop = 0;
  $("panel").querySelector(".x")?.focus({ preventScroll: true });
}

function stat(label, html, key) { return `<div><small${key ? gl(key) : ""}>${label}</small>${html}</div>`; }

function render() {
  const tl = state.tl, L = tl.labels, body = host();
  const ds = divSeries();
  let head = "", stats = "", below = "", values, vol, volLabel, valFmt;

  if (PANELS[cur.type]) {
    const p = PANELS[cur.type];
    if (!p.exists(cur.id)) { if (where === "drawer") closeDetail(); else body.innerHTML = ""; return; }
    const { head: h, html } = p.render(cur.id);
    body.innerHTML = `<header class="ph">${h}${closeBtn()}</header>${html}`;
    chartData = null;
    wire();
    p.mount?.(body);
    if (where === "dock") { dockSel.set(dockKey, { cur, back }); markRows(); } else if (lightDrawer()) markRows();
    return;
  }
  if (cur.type === "item") {
    const it = byId(cur.c, cur.id);
    if (!it) { if (where === "drawer") closeDetail(); else body.innerHTML = '<p class="mute">This item is not in the latest prices.</p>'; return; }
    const raw = priceSeries(cur.c, it), s = adjusted(cur.c, it), ch = s ? changes(s) : {}, sp = supply(cur.c, it);
    values = raw && (cunit === "div" && ds ? raw.map((v, i) => v / ds[i]) : raw);
    vol = volSeries(cur.c, it);
    volLabel = isStash(cur.c) ? "Listings" : "Traded (chaos)";
    valFmt = v => cunit === "div" ? (v >= 10 ? num(v) : v.toPrecision(3)) + " div" : num(v) + "c";
    head = `<div class="pt">${icon(it, cur.c, 44)}<div><h2 id="ptitle">${itemName(cur.c, it)}</h2><p class="small mute">${esc(LABEL[cur.c] || cur.c)}${liquid(it, cur.c) ? "" : ' · <span class="thin" data-gl="thin" tabindex="0">rarely traded</span>'}${tightTag(sp)}</p></div></div>`;
    stats = stat("Price now", `<b>${price(it.p)}</b><span class="mute small"> ${it.p >= state.snap.div ? num(it.p) + "c" : (it.p / state.snap.div).toPrecision(2) + " div"}</span>`)
      + stat(isStash(cur.c) ? "Listed now" : "Traded now", `<b>${isStash(cur.c) ? Math.round(it.v) : num(it.v || 0) + "c"}</b>`)
      + stat("Last " + L.short, pct(ch.short) + amt(s, "short"), "short") + stat("Last " + L.mid, pct(ch.mid) + amt(s, "mid"), "mid") + stat("Last " + L.long, pct(ch.long) + amt(s, "long"), "long")
      + stat("For sale", sp ? (sp.ch != null ? `${supplyPct(sp.ch)} <span class="mute small">over ${sp.span} h</span>` : '<span class="mute small">needs hourly history</span>') : '<span class="mute small">no listing counts</span>', "supply");
    below = `<p class="small mute">${isStash(cur.c)
      ? "For sale is the change in listings: when listings fall while the price holds, the price often follows."
      : "Currency-exchange items have no listing counts on poe.ninja, so there is no for-sale figure; the bars show chaos traded."}</p>`;
  } else {
    const f = FARMS.find(x => x.name === cur.name);
    if (!f) { if (where === "drawer") closeDetail(); else body.innerHTML = ""; return; }
    const r = basket(f), rc = basket(f, cunit === "div" ? "div" : "c");
    if (r.empty || rc.empty) { body.innerHTML = `<header class="ph"><h2 id="ptitle">${esc(f.name)}</h2>${closeBtn()}</header><p class="mute">No usable price history for this farm right now.</p>`; wire(); return; }
    values = rc.idx.map(v => v / rc.idx[0] * 100);
    // volume: chaos traded by the exchange drops, else the stash drops' listings
    const ex = r.used.filter(x => !isStash(x.c)), pool = ex.length ? ex : r.used;
    volLabel = ex.length ? "Traded (chaos)" : "Listings";
    vol = tl.pts.map((_, i) => { let t = 0, any = false; for (const x of pool) { const v = volSeries(x.c, x.it)[i]; if (v != null) { t += v; any = true; } } return any ? t : null; });
    valFmt = v => v.toFixed(1);
    head = `<div class="pt"><div><h2 id="ptitle" class="fname">${esc(f.name)}</h2><p class="small mute">${r.used.length} priced drop${r.used.length === 1 ? "" : "s"} counted</p></div></div>`;
    stats = stat("Trend", pct(r.score), "momentum") + stat("Last " + L.short, pct(r.short), "short") + stat("Last " + L.mid, pct(r.mid), "mid") + stat("Last " + L.long, pct(r.long), "long")
      + stat("Drops rising", `<b>${Math.round(r.breadth * 100)}%</b><span class="mute small"> of drops</span>`, "breadth")
      + stat("For sale", r.supply != null ? `${supplyPct(r.supply)} <span class="mute small">over ${r.supplySpan} h</span>` : `<span class="mute small">${r.supplyShare > 0 ? "needs hourly history" : "no listing counts"}</span>`, "supply");
    const top = [...r.used].sort((a, b) => b.w - a.w).slice(0, 15), e = f.inputs && entry(f.inputs);
    const mover = [...r.used].sort((a, b) => b.ch.mid - a.ch.mid)[0];
    below = `${e ? `<p class="small">Entry per unit: <strong>${price(e.sum)}</strong>. ${e.text}</p>` : ""}${mover ? `<p class="small">Biggest riser over ${L.mid}: ${itemName(mover.c, mover.it)} ${pct(mover.ch.mid)}</p>` : ""}${r.since != null ? `<p class="small">Since then: ${pct(r.since)}</p>` : ""}
      <div class="eyebrow"><span${gl("weight")}>Biggest drops</span> <span class="mute">${top.length} of ${r.used.length}, by how much they trade</span></div>${itemRows(top)}
      <p class="small mute">Chart: value of the farm's drops, start = 100.${r.supply != null ? ` For sale is the listing change of its listed drops (${Math.round(r.supplyShare * 100)}% of the farm's weight).` : ""}</p>${f.note ? `<p class="small mute">${esc(f.note)}</p>` : ""}`;
  }

  const unitLabel = cur.type === "farm" ? (cunit === "div" ? "Index in divines" : "Index in chaos") : null;
  body.innerHTML = `<header class="ph">${head}${closeBtn()}</header>
    ${back && cur.type === "item" ? `<button type="button" class="lnk backlnk" data-back>← ${esc(titleOf(back))}</button>` : ""}
    <div class="pstats">${stats}</div>
    <div class="ctl"><div class="seg" role="group" aria-label="Chart in"><button type="button" data-u="c" aria-pressed="${cunit === "c"}">Chaos</button><button type="button" data-u="div" aria-pressed="${cunit === "div"}">Divine</button></div>
      <span class="small mute">${unitLabel ? unitLabel + " · " : ""}last ${longH(tl.W)}</span></div>
    <div class="readout" id="readout" aria-live="off"></div>
    <div class="chart" id="chart"></div>
    ${tl.sparkPts ? `<p class="small cov">Shaded part: poe.ninja's daily sparkline (hourly history doesn't reach that far yet), so it is smoothed and has no volume.</p>` : ""}
    ${below}`;
  chartData = values ? { values, vol, volLabel, valFmt } : null;
  drawChart();
  wire();
  if (where === "dock") { dockSel.set(dockKey, { cur, back }); markRows(); }
  else if (lightDrawer()) markRows();
  document.dispatchEvent(new CustomEvent("detailshown", { detail: { where, farm: (back || cur).type === "farm" ? (back || cur).name : null } }));
}
const closeBtn = () => where === "drawer" ? '<button class="x" aria-label="Close">✕</button>' : "";

function wire() {
  const body = host();
  const x = body.querySelector(".x"); if (x) x.onclick = closeDetail;
  body.querySelectorAll("[data-u]").forEach(b => b.onclick = () => { cunit = b.dataset.u; render(); });
  const bk = body.querySelector("[data-back]");
  if (bk) bk.onclick = () => { cur = back; back = null; render(); body.scrollTop = 0; (where === "drawer" ? $("panel") : body).scrollTop = 0; };
  // an item inside a farm or boss opens with a link back to it
  if (cur && cur.type !== "item") body.querySelectorAll("[data-item]").forEach(b => b.addEventListener("click", ev => {
    ev.stopPropagation(); const i = b.dataset.item.indexOf("|"); openItem(b.dataset.item.slice(0, i), b.dataset.item.slice(i + 1), cur);
  }));
}

// ---------- chart ----------
function ticks(lo, hi, n) {
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw);
  const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(+v.toPrecision(12));
  return out;
}

function drawChart() {
  const body = host(), el = body.querySelector(".chart"), ro = body.querySelector(".readout");
  if (!el) return;
  if (!chartData) { el.innerHTML = '<p class="mute small">Not enough price data for a chart.</p>'; ro.innerHTML = ""; return; }
  const { values, vol, volLabel, valFmt } = chartData, pts = state.tl.pts, span = state.tl.W || 1;
  const w = Math.max(280, Math.round(el.clientWidth || 420)), ph = 190, vh = 52, gap = 10, axh = 20, h = ph + gap + vh + axh;
  const pl = 6, pr = 54, pw = w - pl - pr;
  let lo = Math.min(...values), hi = Math.max(...values);
  if (hi - lo < hi * .01) { lo -= hi * .01 || 1; hi += hi * .01 || 1; }
  const pad = (hi - lo) * .08; lo -= pad; hi += pad;
  const X = a => pl + (span - a) / span * pw, Y = v => 6 + (hi - v) / (hi - lo) * (ph - 12);
  const xs = pts.map(p => X(p.a)), ys = values.map(Y);
  const vmax = Math.max(0, ...vol.filter(v => v != null));
  const VY = v => ph + gap + vh - (vmax ? v / vmax * vh : 0);
  const sp = pts.findIndex(p => p.src !== "spark"), sparkEnd = sp < 0 ? pts.length - 1 : sp;   // spark points are the oldest
  const path = (a, b) => xs.slice(a, b + 1).map((x, k) => (k ? "L" : "M") + x.toFixed(1) + " " + ys[a + k].toFixed(1)).join("");
  const up = values[values.length - 1] >= values[0], col = `var(--${up ? "up" : "down"})`;
  const bw = Math.max(2, Math.min(14, pw / pts.length * .6));
  const yt = ticks(lo, hi, 4).filter(v => Y(v) > 4 && Y(v) < ph - 4);
  // x labels: about 5, by time
  const xt = []; const nx = Math.min(5, pts.length);
  const short = span <= 48;
  const xl = i => new Date(pts[i].t).toLocaleString([], short ? { hour: "2-digit", minute: "2-digit" } : { month: "short", day: "numeric" });
  for (let k = 0; k < nx; k++) {
    const i = Math.round(k * (pts.length - 1) / Math.max(1, nx - 1));
    if (!xt.includes(i) && !xt.some(j => xl(j) === xl(i))) xt.push(i);
  }
  // drop labels that would touch on narrow charts (grid points are not evenly spaced in time); keep the last
  for (let k = xt.length - 2; k >= 0; k--) if (xs[xt[k + 1]] - xs[xt[k]] < 62) xt.splice(k === 0 && xt.length > 2 ? 1 : k, 1);

  el.innerHTML = `<svg class="pchart" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" tabindex="0" role="img" aria-label="Price chart. Use the arrow keys to move through points.">
    <defs><linearGradient id="pcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".25"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    ${sparkEnd > 0 ? `<rect class="sparkzone" x="${pl}" y="0" width="${(xs[sparkEnd] - pl).toFixed(1)}" height="${ph + gap + vh}"/><text class="zl" x="${pl + 6}" y="14">daily sparkline</text>` : ""}
    ${yt.map(v => `<line class="grid" x1="${pl}" x2="${pl + pw}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="yl" x="${pl + pw + 6}" y="${(Y(v) + 4).toFixed(1)}">${esc(valFmt(v))}</text>`).join("")}
    <line class="base" x1="${pl}" x2="${pl + pw}" y1="${ph + gap + vh}" y2="${ph + gap + vh}"/>
    <text class="yl" x="${pl + pw + 6}" y="${ph + gap + 10}">${vmax ? esc(num(vmax)) : ""}</text>
    ${vol.map((v, i) => v == null ? "" : `<rect class="vb" data-i="${i}" x="${(xs[i] - bw / 2).toFixed(1)}" y="${VY(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(ph + gap + vh - VY(v)).toFixed(1)}"/>`).join("")}
    <path d="${path(sparkEnd, pts.length - 1)}L${xs[xs.length - 1].toFixed(1)} ${ph}L${xs[sparkEnd].toFixed(1)} ${ph}Z" fill="url(#pcg)"/>
    ${sparkEnd > 0 ? `<path d="${path(0, sparkEnd)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="4 4" opacity=".75"/>` : ""}
    <path d="${path(sparkEnd, pts.length - 1)}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${xt.map(i => `<text class="xl" x="${xs[i].toFixed(1)}" y="${h - 4}" text-anchor="${i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"}">${esc(xl(i))}</text>`).join("")}
    <g class="cross" visibility="hidden"><line x1="0" x2="0" y1="0" y2="${ph + gap + vh}"/><circle r="4.5" fill="var(--bg)" stroke="${col}" stroke-width="2"/></g>
    <rect class="hit" x="${pl}" y="0" width="${pw}" height="${ph + gap + vh}" fill="transparent"/></svg>`;

  const svg = el.querySelector("svg"), g = svg.querySelector(".cross"), ln = g.querySelector("line"), dot = g.querySelector("circle");
  const set = i => {
    g.setAttribute("visibility", "visible");
    ln.setAttribute("x1", xs[i]); ln.setAttribute("x2", xs[i]); dot.setAttribute("cx", xs[i]); dot.setAttribute("cy", ys[i]);
    svg.querySelectorAll(".vb.on").forEach(b => b.classList.remove("on")); svg.querySelector(`.vb[data-i="${i}"]`)?.classList.add("on");
    readout(i);
  };
  const reset = () => { g.setAttribute("visibility", "hidden"); svg.querySelectorAll(".vb.on").forEach(b => b.classList.remove("on")); readout(pts.length - 1); };
  let ki = pts.length - 1;
  const nearest = ev => {
    const box = svg.getBoundingClientRect(), x = (ev.clientX - box.left) * (w / box.width);
    let i = 0; xs.forEach((v, k) => { if (Math.abs(v - x) < Math.abs(xs[i] - x)) i = k; }); return i;
  };
  svg.addEventListener("pointermove", ev => { ki = nearest(ev); set(ki); });
  svg.addEventListener("pointerdown", ev => { ki = nearest(ev); set(ki); });
  svg.addEventListener("pointerleave", reset);
  svg.addEventListener("blur", reset);
  svg.addEventListener("keydown", ev => {
    const k = { ArrowLeft: -1, ArrowRight: 1, Home: -1e9, End: 1e9 }[ev.key]; if (k == null) return;
    ev.preventDefault(); ki = Math.max(0, Math.min(pts.length - 1, ki + k)); set(ki);
  });

  function readout(i) {
    const p = pts[i], v = values[i], vv = vol[i];
    ro.innerHTML = `<span class="rt">${esc(fmtTime(p.t))}<span class="mute"> · ${esc(agoText(p.a))}${p.src === "spark" ? " · daily sparkline" : ""}</span></span>
      <b>${esc(valFmt(v))}</b>${i ? ` <span class="mute small">vs start</span> ${pct(v / values[0] - 1)}` : ""}
      <span class="rv"><span class="mute">${volLabel}</span> ${vv != null ? esc(num(vv)) : '<span class="mute">–</span>'}</span>`;
  }
  reset();
}

let rz;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { syncDock(); if (cur) drawChart(); }, 120); });
addEventListener("keydown", ev => { if (ev.key === "Escape" && where === "drawer") closeDetail(); });
// wide drawer: a click outside it (and not on another row or item) closes it
document.addEventListener("click", ev => {
  if (!lightDrawer() || !ev.isTrusted) return;
  if (ev.target.closest?.("#panel,[data-farm],[data-item],[data-row],#tip,#scrim") || !ev.target.isConnected) return;
  closeDetail();
});
