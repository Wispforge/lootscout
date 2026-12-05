// Plain-language explanations of the site's terms: hover, focus or tap any element with data-gl="<key>"
// (or data-tip="<text>") to see one in the shared tooltip (#tip).
// The "How to read this" guide under the header (#guide) is built from the same entries.
// Texts are functions so they can quote the current window's horizons.
import { state } from "./state.js";
import { longH } from "./timeline.js";
const $ = id => document.getElementById(id);   // local copies: ui.js imports this module
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const L = () => state.tl?.labels || { short: "3h", mid: "10h", long: "24h" };

const per = () => state.tl ? longH(state.tl.W) : "24 hours";
const UNITW = { rel: "compared with the market", div: "in divines", c: "in chaos" };

export const GLOSS = {
  window: () => ["Look back", `How far back to compare prices. The three change columns are the last ${L().short}, ${L().mid} and ${L().long}.`],
  unit: () => ["Show changes", `<b>vs the market</b> (default) takes out the drift that moves every price at once, so 0% means "moved like everything else" and +10% means it beat the market by about 10%. <b>In divines</b> and <b>in chaos</b> show the plain price change.`],
  rel: () => ["vs the market", `0% means it moved like the typical item; +10% means it beat the market by about 10%. Switch to plain chaos or divine changes under Options.`],
  momentum: () => ["Trend", `The average of the last ${L().short} and ${L().mid} changes: what is moving right now. Farms are ranked by it unless you pick another order under Options.`],
  compare: () => ["Compare with earlier prices", "Adds a \"Since then\" column: the change since an earlier hourly price pull. Handy to see what moved since you last looked."],
  short: () => [`Last ${L().short}`, `Change over the last ${L().short}. For a farm: the average change of its drops, weighted by how much they trade.`],
  mid: () => [`Last ${L().mid}`, `Change over the last ${L().mid}. For a farm: the average change of its drops, weighted by how much they trade.`],
  long: () => [`Last ${L().long}`, `Change over the whole ${per()}. For a farm: the average change of its drops, weighted by how much they trade.`],
  value: () => ["Drop value chart", `The value of the farm's drops over the last ${per()}, start = 100. Hover it to read any point.`],
  breadth: () => [`Drops rising`, `The share of the farm's drops (weighted by trade) that went up over the last ${L().mid}. High means a broad rise; low means one or two items carry the farm.`],
  supply: () => ["For sale", "How the number of listings changed. Fewer for sale while the price holds often comes before a rise. Only items sold through listings have counts (not the currency exchange)."],
  weight: () => ["Biggest drops", "Drops count by how much they trade: √(chaos traded) on the currency exchange, √(price × listings) for listed items. Rarely traded items count zero, and no single item may be over 40% of a farm."],
  traded: () => ["Traded / listed", "<b>Traded</b>: chaos value that changed hands on the currency exchange in the last day. <b>Listed</b>: how many are up for sale, with the change in listings over the window."],
  thin: () => ["Rarely traded", "Under 200c a day on the exchange, or under 10 listings. Its price is easy to move, so it does not count in farm scores."],
  tight: () => ["Fewer for sale", "Listings fell 15% or more while the price rose less than 10%. Supply often dries up before a price rises."],
  few: () => ["Few items", "Fewer than three of this farm's drops trade enough to count, so one item drives its numbers."],
  divine: () => ["Divine Orb in chaos", "How the Divine Orb's chaos price moved. When divines rise, chaos is worth less and chaos prices drift up across the board: that is what \"vs the market\" takes out."],
  market: () => ["Typical item in chaos", "The median price change of every regularly traded farm item, in chaos. This is \"the market\" that changes are compared with by default."],
  since: () => ["Since then", "The change since the earlier prices picked under Options → Compare with earlier prices."],
  entryvs: () => ["Loot vs entry", `How the drops' prices moved compared with the entry cost over the last ${L().long}. Above 0: the loot got pricier relative to what it costs to fight the boss. (1 + loot change) ÷ (1 + entry change) − 1.`],
  asking: () => ["Asking prices", "poe.ninja prices are what sellers ask, not what items sold for, so profits here are ceilings."],
  profit: () => ["Not profit per hour", "Drop rates are not public, so this site cannot say how much a farm earns. It shows which farms' loot is getting more (or less) valuable."],
};

export { UNITW };

/** ` data-gl="key"`: hover/tap explanation for a term. */
export const gl = key => ` data-gl="${key}"`;

function entry(key) {
  return GLOSS[key]?.() || null;
}

// ---------- tooltip ----------
export function initGlossary() {
  const tip = $("tip");
  let cur = null, touch = false;
  const hide = () => { if (!cur) return; tip.hidden = true; tip.classList.remove("gtip"); cur = null; };
  const show = el => {
    const e = el.dataset.gl ? entry(el.dataset.gl) : [null, esc(el.dataset.tip)];
    if (!e) return;
    cur = el;
    tip.innerHTML = (e[0] ? `<b>${esc(e[0])}</b>` : "") + e[1];
    tip.classList.add("gtip"); tip.hidden = false;
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)) + "px";
    tip.style.top = (r.top - th - 10 < 8 ? r.bottom + 10 : r.top - th - 10) + "px";
  };
  const target = ev => ev.target.closest?.("[data-gl],[data-tip]");
  document.addEventListener("pointerover", ev => { if (ev.pointerType === "touch") return; const t = target(ev); if (t && t !== cur) show(t); else if (!t) hide(); });
  document.addEventListener("focusin", ev => { const t = target(ev); if (t) show(t); else hide(); });
  document.addEventListener("pointerdown", ev => { touch = ev.pointerType === "touch"; if (touch && !target(ev)) hide(); }, true);
  // On touch, tapping a term shows its explanation instead of also opening the row it sits in.
  document.addEventListener("click", ev => {
    const t = target(ev); if (!t || !touch || t.closest("button.lnk,select,a")) return;
    ev.stopPropagation(); ev.preventDefault();
    if (cur === t) hide(); else show(t);
  }, true);
  document.addEventListener("scroll", hide, { passive: true, capture: true });
  addEventListener("keydown", ev => { if (ev.key === "Escape") hide(); });
}

// ---------- "How to read this" ----------
export function renderGuide() {
  const box = $("guide"); if (!box) return;
  const card = (key, extra = "", title) => { const [t, d] = entry(key); return `<div class="gcard"><h4>${esc(title || t)}</h4><p>${d}</p>${extra}</div>`; };
  box.innerHTML = `<div class="ghead"><div class="eyebrow">How to read this</div><button type="button" class="lnk gclose" aria-label="Hide the guide">Hide ✕</button></div>
    <p class="glead">Every hour this site reads poe.ninja prices and checks <b>which farms' drops are getting more valuable</b>. A farm near the top has loot whose price is rising faster than the rest of the market. It is <b>not profit per hour</b>: drop rates are not public. Hover or tap any <span class="gl-demo">underlined word</span> for a short explanation.</p>
    <div class="ggrid">${card("rel")}${card("momentum")}${card("short", `<p class="mute small">Same for ${L().mid} and ${L().long}. Pick 24h, 3 days or 7 days at the top to look further back.</p>`, `${L().short} · ${L().mid} · ${L().long}`)}${card("supply")}${card("thin")}${card("asking")}</div>`;
  box.querySelector(".gclose").onclick = () => toggleGuide(false);
}
export function toggleGuide(open) {
  const box = $("guide"), btn = $("guidebtn");
  box.hidden = !open; btn.setAttribute("aria-expanded", open);
  try { localStorage.setItem("guide", open ? "1" : "0"); } catch {}
  btn.classList.toggle("on", open);
  if (open) { renderGuide(); box.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
}
