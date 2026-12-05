// Shared pieces for the Atlas Night variations (F–J). They load the live site's css/style.css, so the
// tokens, cards, signal pills and list rows are the real ones; this adds the header, the toolbar and the
// detail drawer in the same style, built on mockups/shared.js (real data + real farm maths).
import { pct, price, esc, icon, spark, chartHost, num, rarity, tradedText } from "./shared.js";

export const $ = id => document.getElementById(id);
export const nm = (c, it) => `<span class="c-${rarity(c)}">${esc(it.n)}</span>`;
export const sig = s => `<span class="sig ${s.k}">${esc(s.t)}</span>`;
export const tops = (r, n = 4) => (r.top.length ? r.top : r.drops).slice(0, n);
export const stk = (r, n = 3, size = 30) => `<span class="stk">${tops(r, n).map(x => icon(x.it, x.c, size)).join("")}</span>`;
export const cluster = (r, size = 48) => `<div class="cluster">${tops(r).map(x => `<span title="${esc(x.it.n)} · ${price(x.it.p)}">${icon(x.it, x.c, size)}</span>`).join("")}</div>`;
export const sub = (r, l) => `${Math.round(r.breadth * 100)}% of drops up over ${l.mid}${r.supply != null ? ` · listings <span class="sup ${r.supply < -.015 ? "down" : r.supply > .015 ? "up" : "flat"}"><i aria-hidden="true">${r.supply < -.015 ? "▼" : r.supply > .015 ? "▲" : "◆"}</i>${r.supply > 0 ? "+" : ""}${Math.round(r.supply * 100)}%</span>` : ""}`;
export const TABS = ["Farms", "Movers", "Bosses", "Flips", "All items"];

export function bar() {
  return `<div class="bar"><div class="bar-in wide"><a class="logo" href="#">Farm Ledger</a><nav role="tablist">${TABS.map((t, i) => `<button role="tab" aria-selected="${!i}">${t}</button>`).join("")}</nav></div></div>`;
}
export function pills(D) {
  const l = D.labels;
  return `<div class="pills"><span class="pill">Divine <b>${num(D.div)}c</b></span><span class="pill">Market ${l.long} <b>${pct(D.marketLong)}</b></span><span class="pill">Rising <b>${D.rising}</b> of ${D.rows.length}</span><span class="pill">Prices <b>${D.updated}</b></span></div>`;
}
export function controls() {
  const sel = (lab, v) => `<label><span>${lab}</span><select><option>${v}</option></select></label>`;
  return `<div class="controls">${sel("Window", "7 days")}${sel("Measure in", "Against the market")}${sel("Sort by", "Momentum")}${sel("Compare with pull", "none")}<button class="refresh"><span aria-hidden="true">↻</span> Refresh prices</button></div>`;
}
export const footer = () => `<footer class="small mute wide">Price data from <a href="https://poe.ninja" rel="noopener">poe.ninja</a>, pulled hourly. This site is not affiliated with or endorsed by Grinding Gear Games. Item art © Grinding Gear Games.</footer>`;

/** Detail content in the live panel's style (.ph, .pstats, .eyebrow, .tbl). */
export function detailHtml(D, t, { closable = true } = {}) {
  const l = D.labels, x_ = closable ? `<button class="x" data-close aria-label="Close">✕</button>` : "";
  if (t.type === "farm") {
    const r = t.row;
    return `<div class="dwrap" data-detail-root data-from="${esc(r.name)}">
      <div class="ph"><div class="pt">${stk(r, 3, 34)}<div><h2>${esc(r.name)}</h2><p class="small mute">${sig(r.sig)} ${sub(r, l)}</p></div></div>${x_}</div>
      <div class="pstats"><div><small>Momentum</small>${pct(r.score)}</div><div><small>${l.short}</small>${pct(r.short)}</div><div><small>${l.mid}</small>${pct(r.mid)}</div><div><small>${l.long}</small>${pct(r.long)}</div><div><small>Breadth</small><b>${Math.round(r.breadth * 100)}%</b></div><div><small>Drops weighted</small><b>${r.drops.length}</b></div></div>
      <div class="eyebrow">Drop value <span class="mute">against the market, start = 100</span></div>
      ${chartHost({ series: r.idx, base: 100, h: 250, label: r.name + " drop value", fmt: v => v.toFixed(0) })}
      <div class="eyebrow">Heaviest drops</div>
      <div class="tbl"><table><thead><tr><th>Item</th><th>Price</th><th>Weight</th><th>${l.short}</th><th>${l.long}</th></tr></thead><tbody>${r.drops.slice(0, 12).map(x => `<tr class="go" data-item="${esc(x.c + "|" + x.it.id)}"><td class="item"><span>${icon(x.it, x.c, 22)}${nm(x.c, x.it)}</span></td><td>${price(x.it.p)}</td><td class="mute">${Math.round(x.share * 100)}%</td><td>${pct(x.ch.short)}</td><td>${pct(x.ch.long)}</td></tr>`).join("")}</tbody></table></div>
      ${r.f.note ? `<p class="small mute">${esc(r.f.note)}</p>` : ""}</div>`;
  }
  const x = t.x, it = x.it;
  return `<div class="dwrap" data-detail-root data-from="${esc(t.from || "")}">${t.from ? `<button class="lnk backlnk" data-farm="${esc(t.from)}">← ${esc(t.from)}</button>` : ""}
    <div class="ph"><div class="pt">${icon(it, x.c, 44)}<div><h2>${nm(x.c, it)}</h2><p class="small mute">${esc(x.cat)} · ${tradedText(x)}${x.liquid ? "" : ' <span class="thin">thin</span>'}</p></div></div>${x_}</div>
    <div class="pstats"><div><small>Price</small><b>${price(it.p)}</b></div><div><small>${x.stash ? "Listed" : "Traded"}</small><b>${x.stash ? Math.round(it.v).toLocaleString("en-US") : num(it.v || 0) + "c"}</b></div><div><small>${l.short}</small>${pct(x.ch.short)}</div><div><small>${l.mid}</small>${pct(x.ch.mid)}</div><div><small>${l.long}</small>${pct(x.ch.long)}</div><div><small>Unit</small><b class="mute">vs market</b></div></div>
    <div class="eyebrow">Price <span class="mute">chaos · bars: ${x.stash ? "listings" : "chaos traded"}</span></div>
    ${x.s ? chartHost({ series: x.s, vols: x.vols, h: 270, label: it.n, fmt: v => price(v), volFmt: v => x.stash ? Math.round(v) + " listed" : num(v) + "c traded" }) : '<p class="mute">Not enough history yet.</p>'}</div>`;
}
/** The live site's right-hand drawer (#scrim + #panel). */
export const drawer = {
  show(html) { $("pbody").innerHTML = html; $("panel").hidden = false; $("scrim").hidden = false; document.body.classList.add("panel-open"); $("panel").scrollTop = 0; },
  close() { $("panel").hidden = true; $("scrim").hidden = true; document.body.classList.remove("panel-open"); },
};
export { pct, price, esc, icon, spark, num };
