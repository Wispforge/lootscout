// Formatting and shared HTML: changes, icons, name colours, sparklines, supply tags, item table.
import { state, M } from "./state.js";
import { changes, liquid, isStash, sinceChange, supply } from "./metrics.js";
import { agoText } from "./timeline.js";
import { gl } from "./glossary.js";
import { ICON_EXT } from "./config.js";
import { num } from "./money.js";

export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** up / down / flat (±1.5% counts as flat). */
export const dir = v => v > .015 ? "up" : v < -.015 ? "down" : "flat";
const ARROW = { up: "▲", down: "▼", flat: "◆" };
const WORD = { up: "up", down: "down", flat: "about flat" };
/** Percentage change: colour plus an arrow, never colour alone. */
export const pct = v => {
  if (v == null) return '<span class="chg flat">–</span>';
  const d = dir(v), t = (v * 100).toFixed(Math.abs(v) < .1 ? 1 : 0);
  return `<span class="chg ${d}"><i aria-hidden="true">${ARROW[d]}</i><span class="sr">${WORD[d]} </span>${+t === 0 ? "0.0" : (v > 0 ? "+" : "") + t.replace("-", "−")}%</span>`;
};
export { num };
/** Price in the game's base unit: "156c" / "37ex", or divines from 1 div up (js/money.js). */
export const price = c => M().fmt(c, state.snap.div);
/** Signed amount: "+36c", "+12ex", "−1.2 div" (a divine or more is shown in divines). */
export const signedPrice = d => (d > 0 ? "+" : d < 0 ? "−" : "±") + price(Math.abs(d));
/** How much a price series moved over a horizon ("short" | "mid" | "long"), as a small line under its %. */
export function amt(s, k, tl = state.tl) {
  if (!s) return "";
  const i = k === "short" ? tl.iS : k === "mid" ? tl.iM : 0, d = s[tl.L] - s[i];
  const alt = Math.abs(d) >= state.snap.div ? Math.round(Math.abs(d)) + M().sym : (Math.abs(d) / state.snap.div * 100).toFixed(Math.abs(d) / state.snap.div < .1 ? 1 : 0) + "% of a divine";
  return `<small class="amt" title="${d < 0 ? "Down" : "Up"} ${esc(price(Math.abs(d)))} (${alt}) per item">${signedPrice(d)}</small>`;
}

/** In-game name colour for a category. */
export const rarity = c => c === "DivinationCard" ? "div" : c === "SkillGem" || c === "UncutGems" || c === "LineageSupportGems" ? "gem" : /^Unique/.test(c) ? "unique"
  : /Map$/.test(c) ? "magic" : c === "Beast" ? "rare" : c === "BaseType" || c === "ClusterJewel" ? "normal" : "currency";
export const itemName = (c, it) => `<span class="c-${rarity(c)}">${esc(it.n)}</span>`;

/** Cached icon. Divination cards show their in-game picture (scripts/cards.mjs) in a small card frame, or a plain
 *  card glyph when it isn't known. */
export const icon = (it, c, size = 22) => it.i && c === "DivinationCard"
  ? `<img class="ico card" src="icons/${esc(it.i)}.${ICON_EXT}" alt="" loading="lazy" style="--s:${size}px">`
  : it.i ? `<img class="ico" src="icons/${esc(it.i)}.${ICON_EXT}" alt="" loading="lazy" width="${size}" height="${size}" style="--s:${size}px">`
  : c === "DivinationCard" ? `<span class="cardglyph" style="width:${Math.round(size * .7)}px;height:${size}px"></span>`
  : `<span class="ico" style="--s:${size}px"></span>`;

export function ago(t) {
  const h = (Date.now() - Date.parse(t)) / 36e5;
  return h < 1 ? Math.max(1, Math.round(h * 60)) + " min ago" : h < 48 ? Math.round(h) + " h ago" : Math.round(h / 24) + " days ago";
}

let sparkId = 0;
/** Sparkline over the current window (series on state.tl's grid, x placed by time). Hover or touch
 *  shows each point with the window start = 100. `trend` (e.g. a farm's weighted change over the
 *  window) sets the colour when the line's own end-vs-start could disagree with it. */
/** stretch: fill its box (preserveAspectRatio none, no end dot), for a chart column of any width. */
export function spark(s, label, w = 110, h = 28, trend, stretch = false) {
  if (!s) return "";
  const tl = state.tl, pts = tl.pts, span = tl.W || 1;
  const lo = Math.min(...s), hi = Math.max(...s), rng = Math.max(hi - lo, Math.abs(hi) * .02 || .02);
  const pt = s.map((v, i) => [3 + (span - pts[i].a) / span * (w - 6), h - 3 - (v - lo) / rng * (h - 6)]);
  const line = pt.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  const e = pt[pt.length - 1], d = (trend ?? s[s.length - 1] / s[0] - 1) >= 0 ? "up" : "down", col = `var(--${d})`, id = "g" + ++sparkId;
  const vals = s.map(v => Math.round(v / s[0] * 100));
  const lab = pts.map(p => agoText(p.a) + (p.src === "spark" ? " (daily sparkline)" : "")).join("|");
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${stretch ? ' preserveAspectRatio="none"' : ""} role="img" aria-label="${esc(label)}: shape over ${tl.labels.long}, ${d}" data-l="${esc(label)}" data-t="${esc(lab)}" data-v="${vals.join(",")}" data-x="${pt.map(p => p[0].toFixed(1)).join(",")}" data-y="${pt.map(p => p[1].toFixed(1)).join(",")}">`
    + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>`
    + `<path d="${line}L${e[0].toFixed(1)} ${h}L${pt[0][0].toFixed(1)} ${h}Z" fill="url(#${id})"/>`
    + `<path d="${line}" fill="none" stroke="${col}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + (stretch ? "" : `<circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2.6" fill="${col}"/>`)
    + `<g class="hov"><line x1="0" x2="0" y1="0" y2="${h}" stroke="var(--gold2)" stroke-dasharray="2 2" vector-effect="non-scaling-stroke"/><circle r="3.6" fill="var(--bg)" stroke="${col}" stroke-width="2"/></g></svg>`;
}

/** One shared tooltip for every sparkline on the page. */
export function initTooltips() {
  const tip = $("tip");
  let cur = null;
  const hide = () => { tip.hidden = true; cur?.classList.remove("on"); cur = null; };
  const show = ev => {
    const svg = ev.target.closest?.("svg.spark");
    if (!svg) { if (cur) hide(); return; }
    if (cur !== svg) { cur?.classList.remove("on"); cur = svg; svg.classList.add("on"); }
    const xs = svg.dataset.x.split(",").map(Number), ys = svg.dataset.y.split(",").map(Number), vs = svg.dataset.v.split(","), ts = svg.dataset.t.split("|");
    const box = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, sx = box.width / vb.width, sy = box.height / vb.height;
    const x = (ev.clientX - box.left) / sx;
    let i = 0; xs.forEach((v, k) => { if (Math.abs(v - x) < Math.abs(xs[i] - x)) i = k; });
    const g = svg.querySelector(".hov");
    g.querySelector("line").setAttribute("x1", xs[i]); g.querySelector("line").setAttribute("x2", xs[i]);
    g.querySelector("circle").setAttribute("cx", xs[i]); g.querySelector("circle").setAttribute("cy", ys[i]);
    const ch = vs[i] - 100;
    tip.innerHTML = `<b>${esc(svg.dataset.l)}</b>${esc(ts[i])}: <strong>${vs[i]}</strong> <span class="chg ${ch > 1.5 ? "up" : ch < -1.5 ? "down" : "flat"}"><i aria-hidden="true">${ch > 1.5 ? "▲" : ch < -1.5 ? "▼" : "◆"}</i>${ch > 0 ? "+" : ""}${String(ch).replace("-", "−")}%</span><br><span class="mute">vs start of window (= 100)</span>`;
    tip.hidden = false;
    const px = box.left + xs[i] * sx, py = box.top + ys[i] * sy, tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - tw - 8, px - tw / 2)) + "px";
    tip.style.top = (py - th - 12 < 8 ? py + 14 : py - th - 12) + "px";
  };
  document.addEventListener("pointermove", show, { passive: true });
  document.addEventListener("pointerdown", show, { passive: true });
  document.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("pointerleave", hide);
}

/** Listing-count change (supply). Arrow + gold text: fewer listings is not "good" or "bad" by colour alone. */
export const supplyPct = ch => {
  if (ch == null) return '<span class="sup flat">–</span>';
  const d = dir(ch);
  return `<span class="sup ${d}" title="Listings ${ch < 0 ? "down" : "up"} ${Math.abs(Math.round(ch * 100))}%"><i aria-hidden="true">${ARROW[d]}</i><span class="sr">listings ${WORD[d]} </span>${ch > 0 ? "+" : ""}${String(Math.round(ch * 100)).replace("-", "−")}%</span>`;
};
export const tightTag = sp => sp?.tight ? `<span class="tight" data-tip="Listings fell ${Math.round(-sp.ch * 100)}% over ${sp.span} h while the price held. Supply often dries up before a price rises." tabindex="0">fewer for sale</span>` : "";
/** Item name as a button that opens its detail panel. */
export const itemLink = (c, it) => `<button type="button" class="lnk" data-item="${esc(c + "|" + it.id)}">${itemName(c, it)}</button>`;

/** Table of items: list of {c, it, s}. */
/** "unid" tag on items priced unidentified from the trade site (see scripts/fetch.mjs unidPrices). */
export const unidTag = it => it?.unid ? `<span class="thin unid" tabindex="0" data-tip="Sold unidentified, so priced unidentified: median of the 3rd–10th cheapest unidentified instant-buyout listings on the official trade site${it.old ? " (kept from an earlier pull: the trade site did not answer this time)" : ""}. Identified, poe.ninja: ${it.idp != null ? Math.round(it.idp) + "c" : "n/a"}.">unid</span>` : "";

/** sortId: see js/sort.js (lets a tab sort its full list by the clicked column before cutting it). */
export function itemRows(list, sortId) {
  const since = !!state.compare, L = state.tl.labels;
  return `<div class="tbl"><table${sortId ? ` data-sort-id="${esc(sortId)}"` : ""}><thead><tr><th>Item</th><th class="opt">Price</th><th class="opt">Traded / listed</th><th><span class="lw">Last </span>${L.short}</th><th><span class="lw">Last </span>${L.mid}</th><th><span class="lw">Last </span>${L.long}</th>${since ? `<th>Since then</th>` : ""}<th class="opt chc">Chart, ${L.long}</th></tr></thead><tbody>${list.map(x => {
    const ch = x.s ? changes(x.s) : {};
    const thin = !liquid(x.it, x.c), sp = supply(x.c, x.it);
    const key = esc(x.c + "|" + x.it.id);
    return `<tr class="go" data-item="${key}" data-row="${key}"><td class="item"><span>${icon(x.it, x.c, 28)}<span>${itemLink(x.c, x.it)}${thin ? '<span class="thin">rarely traded</span>' : ""}${tightTag(sp)}${unidTag(x.it)}<small class="mp">${price(x.it.p)}</small></span></span></td><td class="opt">${price(x.it.p)}</td><td class="opt">${isStash(x.c) ? `${Math.round(x.it.v)} listed${sp?.ch != null ? " " + supplyPct(sp.ch) : ""}` : M().base(x.it.v || 0)}</td><td>${pct(ch.short)}${amt(x.s, "short")}</td><td>${pct(ch.mid)}${amt(x.s, "mid")}</td><td>${pct(ch.long)}${amt(x.s, "long")}</td>${since ? `<td>${pct(sinceChange(x.c, x.it))}</td>` : ""}<td class="opt chc">${spark(x.s, x.it.n, 220, 30, undefined, true)}</td></tr>`;
  }).join("")}</tbody></table></div>`;
}
