// Term explanations: tooltips for data-gl / data-tip, and the "How to read this" guide.
import { state, G, M } from "./state.js";
import { longH } from "./timeline.js";
const $ = id => document.getElementById(id);   // local copies: ui.js imports this module
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const L = () => state.tl?.labels || { short: "3h", mid: "10h", long: "24h" };

const per = () => state.tl ? longH(state.tl.W) : "24 hours";
/** Money words for the current game: "chaos"/"36c" in PoE1, "exalted"/"36ex" in PoE2. */
const U = () => M().name, S = () => M().sym;
/** The "rarely traded" line: PoE1 a fixed 200c, PoE2 a share of a divine (js/games.js th). */
const thinAmt = () => { const div = state.snap?.div || 1, t = G().th(div); return G().unit === "c" ? M().base(t.liquid) : M().fmt(t.liquid, div); };

export const GLOSS = {
  window: () => ["Look back", `How far back to compare prices. The three change columns are the last ${L().short}, ${L().mid} and ${L().long}.`],
  changes: () => ["Price changes", `Every change is the plain ${U()} price: an item that went from 36${S()} to 72${S()} shows <b>+100%</b>, with <b>+36${S()}</b> under it (a divine or more is shown in divines). For a farm it is the average change of its drops, weighted by how much they trade. When the whole market drifts (early in a league most prices fall), Options shows how the Divine Orb and the typical item moved, so you can tell a real riser from a tide that lifts everything.`],
  momentum: () => ["Trend", `The average of the last ${L().short} and ${L().mid} changes: what is moving right now. Pick it under Options → Rank farms by.`],
  compare: () => ["Compare with earlier prices", "Adds a \"Since then\" column: the change since an earlier hourly price pull. Handy to see what moved since you last looked."],
  short: () => [`Last ${L().short}`, `Change over the last ${L().short}. For a farm: the average change of its drops, weighted by how much they trade.`],
  mid: () => [`Last ${L().mid}`, `Change over the last ${L().mid}. For a farm: the average change of its drops, weighted by how much they trade.`],
  long: () => [`Last ${L().long}`, `Change over the whole ${per()}. For a farm: the average change of its drops, weighted by how much they trade.`],
  value: () => ["Drop value chart", `The value of the farm's drops over the last ${per()}, start = 100. Hover it to read any point.`],
  breadth: () => [`Drops rising`, `The share of the farm's drops (weighted by trade) that went up over the last ${L().mid}. High means a broad rise; low means one or two items carry the farm.`],
  supply: () => ["For sale", "How the number of listings changed. Fewer for sale while the price holds often comes before a rise. Only items sold through listings have counts (not the currency exchange)."],
  weight: () => ["Biggest drops", `Drops count by how much they trade: √(${U()} traded) on the currency exchange, √(price × listings) for listed items. Rarely traded items count zero, and no single item may be over 40% of a farm.`],
  traded: () => ["Traded / listed", `<b>Traded</b>: ${U()} value that changed hands on the currency exchange in the last day. <b>Listed</b>: how many are up for sale, with the change in listings over the window.`],
  thin: () => ["Rarely traded", `Under ${thinAmt()} a day on the exchange, or under 10 listings. Its price is easy to move, so it does not count in farm scores.`],
  tight: () => ["Fewer for sale", "Listings fell 15% or more while the price rose less than 10%. Supply often dries up before a price rises."],
  few: () => ["Few items", "Fewer than three of this farm's drops trade enough to count, so one item drives its numbers."],
  divine: () => [`Divine Orb in ${U()}`, `How the Divine Orb's ${U()} price moved. If it rose 5%, an item that kept its ${U()} price lost about 5% in divines.`],
  market: () => [`Typical item in ${U()}`, `The median price change of every regularly traded farm item, in ${U()}. If it is −10%, most loot got cheaper, so an item at −2% held up better than most.`],
  since: () => ["Since then", "The change since the earlier prices picked under Options → Compare with earlier prices."],
  entryvs: () => ["Loot vs entry", `How the drops' prices moved compared with the entry cost over the last ${L().long}. Above 0: the loot got pricier relative to what it costs to fight the boss. (1 + loot change) ÷ (1 + entry change) − 1.`],
  asking: () => ["Asking prices", "poe.ninja prices are what sellers ask, not what items sold for, so profits here are ceilings."],
  vsdiv: () => ["Against holding divines", "Investments returns are measured in divines: the price divided by the Divine Orb's price that day. +50% means you end with 1.5 times the divines you spent; 0% means you'd have done as well just keeping your divines. Past leagues only: what usually happened, not a promise."],
  usual: () => ["Usual price today", "What the item cost on this same league day in the last 4 leagues (their middle price, in divines). \"2.1× usual\" means it costs over twice that now: buying high, so past returns may not repeat."],
  ceiling: () => ["Past its sell-day high", "It already costs more than it did on the sell day in any of the last 4 leagues. The planner skips it: past leagues never paid more than this by then."],
  badleague: () => ["Bad league", "The return in a weaker past league: the lower quarter of all past leagues. In 3 of 4 leagues it did at least this well. The planner ranks items by this, not by the best case."],
  rosein: () => ["Rose in", "In how many past leagues the item beat holding divines over these days (only leagues with enough good prices count)."],
  band: () => ["Usual path", "The shaded band is the lowest to highest price by league day in the last 4 leagues, the dashed line their middle, the white line this league so far. The light area runs from today to the sell day."],
  profit: () => ["Not profit per hour", "Drop rates are not public, so this site cannot say how much a farm earns. It shows which farms' loot is getting more (or less) valuable."],
};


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
  if (state.tab === "invest") {   // the Investments tab reads differently: league days and divines, not a time window
    box.innerHTML = `<div class="ghead"><div class="eyebrow">How to read this</div><button type="button" class="lnk gclose" aria-label="Hide the guide">Hide ✕</button></div>
    <p class="glead">This tab compares <b>this league with the last 11</b>, day by day from launch. It shows which items usually gain value against divines through a league, whether they already cost more than usual today, and what a budget would buy now. Every return is against holding divines: 0% means you would have done as well keeping them. It is history, <b>not a forecast</b>: leagues differ, and in-game currency only. Hover or tap any <span class="gl-demo">underlined word</span> for a short explanation.</p>
    <div class="ggrid">${card("vsdiv")}${card("usual")}${card("badleague")}${card("band")}${card("ceiling")}${card("asking")}</div>`;
    box.querySelector(".gclose").onclick = () => toggleGuide(false);
    return;
  }
  box.innerHTML = `<div class="ghead"><div class="eyebrow">How to read this</div><button type="button" class="lnk gclose" aria-label="Hide the guide">Hide ✕</button></div>
    <p class="glead">Every hour this site reads poe.ninja prices and checks <b>which farms' drops are getting more valuable</b>. A farm near the top has loot whose price rose the most over the time range picked at the top. It is <b>not profit per hour</b>: drop rates are not public. <b>PoE1 | PoE2</b> at the top switches game (PoE2 has Farms and Prices; its prices are in exalted, from 1 divine up in divines). Hover or tap any <span class="gl-demo">underlined word</span> for a short explanation.</p>
    <div class="ggrid">${card("changes")}${card("momentum")}${card("short", `<p class="mute small">Same for ${L().mid} and ${L().long}. Pick 24h, 3 days or 7 days at the top to look further back.</p>`, `${L().short} · ${L().mid} · ${L().long}`)}${card("supply")}${card("thin")}${card("asking")}</div>`;
  box.querySelector(".gclose").onclick = () => toggleGuide(false);
}
export function toggleGuide(open) {
  const box = $("guide"), btn = $("guidebtn");
  box.hidden = !open; btn.setAttribute("aria-expanded", open);
  try { localStorage.setItem("guide", open ? "1" : "0"); } catch {}
  btn.classList.toggle("on", open);
  if (open) { renderGuide(); box.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
}
