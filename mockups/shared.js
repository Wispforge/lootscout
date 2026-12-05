// Shared plumbing for the design mockups: real data, the real farm maths, and neutral helpers.
// Every mockup page sets <base href="../"> so data/, icons/ and js/ resolve from the site root.
// Nothing here styles anything: each mockup owns its CSS (classes are listed next to each helper).
import { state } from "../js/state.js";
import { FARMS, LABEL, ST } from "../js/config.js";
import { loadLatest, loadIndex } from "../js/data.js";
import { buildTimeline, priceSeries, volSeries, agoText } from "../js/timeline.js";
import { basket, signal, changes, adjusted, market, liquid, isStash, supply } from "../js/metrics.js";

export { LABEL, state };
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const dir = v => v == null ? "flat" : v > .015 ? "up" : v < -.015 ? "down" : "flat";
export const ARROW = { up: "▲", down: "▼", flat: "◆" };
const WORD = { up: "up", down: "down", flat: "about flat" };
export const pctTxt = v => { if (v == null) return "–"; const t = (v * 100).toFixed(Math.abs(v) < .1 ? 1 : 0); return (+t === 0 ? "0.0" : (v > 0 ? "+" : "") + t) + "%"; };
/** <span class="chg up|down|flat"><i>▲</i>+12%</span> — arrow + colour, never colour alone. */
export const pct = v => { const d = dir(v); return v == null ? '<span class="chg flat">–</span>' : `<span class="chg ${d}"><i aria-hidden="true">${ARROW[d]}</i><span class="sr">${WORD[d]} </span>${pctTxt(v)}</span>`; };
export const num = v => v >= 1000 ? Math.round(v).toLocaleString("en-US") : v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toPrecision(2);
export const price = c => c >= state.snap.div ? num(c / state.snap.div) + " div" : num(c) + "c";
export const priceParts = c => c >= state.snap.div ? [num(c / state.snap.div), "div"] : [num(c), "c"];
export const ago = t => { const h = (Date.now() - Date.parse(t)) / 36e5; return h < 1 ? Math.max(1, Math.round(h * 60)) + " min ago" : h < 48 ? Math.round(h) + " h ago" : Math.round(h / 24) + " days ago"; };
/** In-game rarity colour key: currency | unique | div | gem | magic | rare | normal */
export const rarity = c => c === "DivinationCard" ? "div" : /^Unique/.test(c) ? "unique" : /Map$/.test(c) ? "magic" : c === "Beast" ? "rare" : "currency";
/** <img class="ico"> or, for div cards (no art), <span class="cardglyph">. */
export const icon = (it, c, size = 24) => it.i
  ? `<img class="ico" src="icons/${esc(it.i)}.png" alt="" width="${size}" height="${size}" loading="lazy">`
  : c === "DivinationCard" ? `<span class="cardglyph" style="width:${Math.round(size * .72)}px;height:${size}px"></span>`
  : `<span class="ico noart" style="width:${size}px;height:${size}px"></span>`;

/** Loads latest.json + history, builds the 7-day timeline, scores every farm exactly like the live site. */
export async function load() {
  state.snap = await loadLatest();
  state.index = await loadIndex(state.snap.slug);
  state.window = { k: "7d" };
  state.unit = "rel";
  state.tl = await buildTimeline();
  const tl = state.tl, mk = market(tl);
  const rows = [];
  for (const f of FARMS) {
    const r = basket(f);
    if (r.empty) continue;
    const used = [...r.used].sort((a, b) => b.w - a.w), tw = used.reduce((a, x) => a + x.w, 0);
    used.forEach(x => x.share = x.w / tw);
    const top = [...used].filter(x => x.it.p >= 1).sort((a, b) => b.it.p - a.it.p).slice(0, 4);
    const [t, k] = signal(r);
    rows.push({ name: f.name, f, r, sig: { t, k }, score: r.score, short: r.short, mid: r.mid, long: r.long, breadth: r.breadth,
      supply: r.supply, idx: r.idx.map(v => v / r.idx[0] * 100), drops: used, top, n: r.items.length });
  }
  rows.sort((a, b) => b.score - a.score);
  const D = {
    snap: state.snap, tl, rows, labels: tl.labels, div: state.snap.div,
    marketLong: mk[tl.L] / mk[0] - 1, marketSeries: mk.map(v => v / mk[0] * 100),
    rising: rows.filter(x => x.score > .015).length, falling: rows.filter(x => x.score < -.015).length,
    items: Object.values(state.snap.cats).reduce((a, l) => a + l.length, 0),
    updated: ago(state.snap.t), coverage: tl.note.text,
  };
  return D;
}

/** Item detail model: chaos series for the chart, listings/volume bars, changes against the market. */
export function itemInfo(c, it) {
  const s = priceSeries(c, it), rel = adjusted(c, it);
  return { c, it, s, vols: volSeries(c, it), ch: rel ? changes(rel) : {}, stash: isStash(c), liquid: liquid(it, c), sup: supply(c, it), cat: LABEL[c] || c };
}
export const findItem = key => { const [c, id] = key.split("|"); const it = (state.snap.cats[c] || []).find(x => x.id === id); return it && itemInfo(c, it); };
export const tradedText = x => x.stash ? `${Math.round(x.it.v).toLocaleString("en-US")} listed` : `${num(x.it.v || 0)}c traded`;

/** Sparkline. Classes: svg.spark.up|down > .sp-area .sp-line .sp-dot. Points placed by time. */
export function spark(s, { w = 110, h = 28, label = "", trend, dot = true, area = true } = {}) {
  if (!s) return `<svg class="spark none" width="${w}" height="${h}" aria-hidden="true"></svg>`;
  const pts = state.tl.pts, span = state.tl.W || 1;
  const lo = Math.min(...s), hi = Math.max(...s), rng = Math.max(hi - lo, Math.abs(hi) * .02 || .02);
  const pt = s.map((v, i) => [2 + (span - pts[i].a) / span * (w - 5), h - 3 - (v - lo) / rng * (h - 6)]);
  const line = pt.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  const e = pt[pt.length - 1], d = (trend ?? s[s.length - 1] / s[0] - 1) >= 0 ? "up" : "down";
  return `<svg class="spark ${d}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)} over ${state.tl.labels.long}: ${d}">`
    + (area ? `<path class="sp-area" d="${line}L${e[0].toFixed(1)} ${h}L${pt[0][0].toFixed(1)} ${h}Z"/>` : "")
    + `<path class="sp-line" d="${line}" fill="none" vector-effect="non-scaling-stroke"/>`
    + (dot ? `<circle class="sp-dot" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2.4"/>` : "") + `</svg>`;
}

/* ---------- interactive chart ----------
   chartHost(spec) returns a placeholder; mountCharts(root) draws it at the host's width and wires the
   crosshair (pointer, touch, arrow keys). Classes: svg.chart.up|down > .ch-grid .ch-ylab .ch-xlab
   .ch-area .ch-line .ch-line.est (sparkline part, dashed) .ch-base .ch-vol .ch-cross .ch-dot; readout: .ch-read */
const specs = new Map(); let chartN = 0;
export function chartHost(spec) {
  const id = "c" + ++chartN; specs.set(id, spec);
  return `<div class="ch-wrap"><div class="ch-read" aria-live="polite"></div><div class="ch-host" data-chart="${id}" style="height:${spec.h || 240}px"></div></div>`;
}
export function mountCharts(root = document) {
  root.querySelectorAll(".ch-host[data-chart]").forEach(host => draw(host));
}
addEventListener("resize", () => document.querySelectorAll(".ch-host[data-chart]").forEach(h => draw(h)));

function draw(host) {
  const spec = specs.get(host.dataset.chart); if (!spec) return;
  const s = spec.series, n = s.length, pts = state.tl.pts, span = state.tl.W || 1;
  const w = Math.max(240, host.clientWidth), h = spec.h || 240, narrow = w < 420;
  const pad = { l: spec.padL ?? (narrow ? 38 : 50), r: 10, t: 10, b: 22 };
  const volH = spec.vols && spec.vols.some(v => v != null) ? Math.round((h - pad.t - pad.b) * .2) : 0;
  const plotB = h - pad.b - volH - (volH ? 6 : 0);
  const lo0 = Math.min(...s), hi0 = Math.max(...s), r0 = Math.max(hi0 - lo0, Math.abs(hi0) * .04 || 1);
  const lo = lo0 - r0 * .08, hi = hi0 + r0 * .08;
  const X = i => pad.l + (span - pts[i].a) / span * (w - pad.l - pad.r), Y = v => pad.t + (hi - v) / (hi - lo) * (plotB - pad.t);
  const fmt = spec.fmt || (v => num(v));
  let g = "";
  for (let k = 0; k <= 3; k++) { const v = lo + (hi - lo) * k / 3, y = Y(v); g += `<line class="ch-grid" x1="${pad.l}" x2="${w - pad.r}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/><text class="ch-ylab" x="${pad.l - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end">${esc(fmt(v))}</text>`; }
  if (spec.base != null && spec.base > lo && spec.base < hi) g += `<line class="ch-base" x1="${pad.l}" x2="${w - pad.r}" y1="${Y(spec.base).toFixed(1)}" y2="${Y(spec.base).toFixed(1)}"/>`;
  const ticks = narrow ? [0, n - 1] : [0, Math.round((n - 1) / 3), Math.round(2 * (n - 1) / 3), n - 1];
  for (const i of ticks) g += `<text class="ch-xlab" x="${X(i).toFixed(1)}" y="${h - 6}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${esc(agoText(pts[i].a))}</text>`;
  if (volH) {
    const vmax = Math.max(...spec.vols.filter(v => v != null), 1), bw = Math.max(2, (w - pad.l - pad.r) / n * .6);
    spec.vols.forEach((v, i) => { if (v == null) return; const bh = v / vmax * volH; g += `<rect class="ch-vol" x="${(X(i) - bw / 2).toFixed(1)}" y="${(h - pad.b - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}"/>`; });
  }
  const P = s.map((v, i) => [X(i), Y(v)]), lastEst = pts.map(p => p.src === "spark").lastIndexOf(true);
  const path = a => a.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  const area = path(P) + `L${P[n - 1][0].toFixed(1)} ${plotB}L${P[0][0].toFixed(1)} ${plotB}Z`;
  const est = lastEst >= 0 ? P.slice(0, lastEst + 2) : [], real = lastEst >= 0 ? P.slice(lastEst + 1) : P;
  const d = s[n - 1] >= s[0] ? "up" : "down";
  host.innerHTML = `<svg class="chart ${d}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" tabindex="0" role="img" aria-label="${esc(spec.label || "chart")}, use arrow keys to read points">`
    + `<defs><linearGradient id="ga${host.dataset.chart}" x1="0" y1="0" x2="0" y2="1"><stop class="ch-g0" offset="0"/><stop class="ch-g1" offset="1"/></linearGradient></defs>`
    + g + `<path class="ch-area" d="${area}" fill="url(#ga${host.dataset.chart})"/>`
    + (est.length ? `<path class="ch-line est" d="${path(est)}" fill="none"/>` : "") + (real.length > 1 ? `<path class="ch-line" d="${path(real)}" fill="none"/>` : "")
    + `<g class="ch-cross" visibility="hidden"><line x1="0" x2="0" y1="${pad.t}" y2="${h - pad.b}"/><circle class="ch-dot" r="4"/></g></svg>`;
  const svg = host.firstChild, cross = svg.querySelector(".ch-cross"), read = host.parentNode.querySelector(".ch-read");
  const show = i => {
    i = Math.max(0, Math.min(n - 1, i)); svg.dataset.i = i;
    cross.setAttribute("visibility", "visible");
    cross.querySelector("line").setAttribute("x1", P[i][0]); cross.querySelector("line").setAttribute("x2", P[i][0]);
    cross.querySelector("circle").setAttribute("cx", P[i][0]); cross.querySelector("circle").setAttribute("cy", P[i][1]);
    const ch = s[i] / s[0] - 1, v = spec.vols?.[i];
    read.innerHTML = `<span class="rd-t">${esc(agoText(pts[i].a))}${pts[i].src === "spark" ? " · daily sparkline" : ""}</span> <b class="rd-v">${esc(fmt(s[i]))}</b> ${pct(ch)} <span class="rd-s">vs start</span>${v != null ? ` <span class="rd-x">${esc(spec.volFmt ? spec.volFmt(v) : num(v))}</span>` : ""}`;
  };
  const near = ev => { const b = svg.getBoundingClientRect(), x = ev.clientX - b.left; let i = 0; P.forEach((p, k) => { if (Math.abs(p[0] - x) < Math.abs(P[i][0] - x)) i = k; }); return i; };
  svg.addEventListener("pointermove", ev => show(near(ev)));
  svg.addEventListener("pointerdown", ev => show(near(ev)));
  svg.addEventListener("keydown", ev => { const i = +(svg.dataset.i ?? n - 1); if (ev.key === "ArrowLeft") { show(i - 1); ev.preventDefault(); } if (ev.key === "ArrowRight") { show(i + 1); ev.preventDefault(); } });
  show(n - 1);
}

/* ---------- mockup chrome ----------
   run(meta, M): M.overview(D) → html for #app; M.detail(D, target) → html, shown however M.show(html) decides.
   target = {type:"farm", row} | {type:"item", x, from}. URL: ?screen=detail opens the top farm; ?embed=1 hides
   the floating switcher (used by the phone frame and the gallery thumbnails). */
export async function run(meta, M) {
  const q = new URLSearchParams(location.search), embed = q.has("embed"), app = document.getElementById("app");
  if (embed) document.documentElement.classList.add("embed");
  let D;
  try { D = await load(); } catch (e) { app.innerHTML = `<p style="padding:40px">Could not load data/latest.json (${esc(e.message)}). Serve the repo root over HTTP.</p>`; return; }
  const screen = q.get("screen") || "overview";
  if (!embed) document.body.insertAdjacentHTML("beforeend", switcher(meta, screen));
  if (screen === "phone" && !embed) {
    app.innerHTML = `<div class="mk-phone"><div class="mk-phone-in"><iframe title="${esc(meta.name)} at phone width" src="${location.pathname}?embed=1${q.get("detail") ? "&screen=detail" : ""}"></iframe></div><p>390 × 844 · real media queries (the frame is a real 390 px viewport). Tap a farm to see the detail at phone width.</p></div>`;
    document.documentElement.classList.add("mk-phone-mode");
    return;
  }
  app.innerHTML = M.overview(D);
  mountCharts(app);
  const open = target => { const html = M.detail(D, target); M.show(html, target); const el = document.querySelector("[data-detail-root]") || document; mountCharts(el); };
  M.close ||= () => {};
  document.addEventListener("click", ev => {
    const f = ev.target.closest("[data-farm]"), it = ev.target.closest("[data-item]"), x = ev.target.closest("[data-close]");
    if (x) { ev.preventDefault(); M.close(); return; }
    if (it) { ev.preventDefault(); const from = document.querySelector("[data-detail-root]")?.dataset.from; open({ type: "item", x: findItem(it.dataset.item), from: it.dataset.fromFarm || from }); return; }
    if (f) { ev.preventDefault(); open({ type: "farm", row: D.rows.find(r => r.name === f.dataset.farm) }); }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") M.close(); });
  M.mount?.(D, app);
  if (screen === "detail") open({ type: "farm", row: D.rows[0] });
}

function switcher(meta, screen) {
  const b = (s, t) => `<a href="${location.pathname}${s === "overview" ? "" : "?screen=" + s}" ${screen === s ? 'aria-current="page"' : ""}>${t}</a>`;
  return `<nav class="mk-switch" aria-label="Mockup screens"><a href="mockups/index.html" title="Back to the gallery">◂ Gallery</a><b>${esc(meta.letter)} · ${esc(meta.name)}</b>${b("overview", "Overview")}${b("detail", "Detail")}${b("phone", "Phone")}</nav>`;
}
