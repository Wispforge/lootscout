// Flips: recipes (PoE1 combine, essences, oils; PoE2 js/recipes.js) and PoE1 gem levelling / Vaal EV. Upper bounds.
import { state, M } from "../state.js";
import { RECIPES2 } from "../recipes.js";
import { loadExtra } from "../data.js";
import { esc, price, icon, ago, itemLink } from "../ui.js";
import { liquid, TH } from "../metrics.js";
import { gl } from "../glossary.js";

const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };

/** Vaal Orb on a skill gem (PoE1): 25% no change, 25% Vaal version (no change if the gem has none),
 *  25% level ±1, 25% quality ±1–10 (capped at 23). From 20%, a quality gain reaches 23% 8 times in 10. */
export const FLIP_VAAL = { same: .25, vaal: .25, up: .125, down: .125, qUp: .125, qDown: .125, q23: .8 };

const MINS = [3, 5, 10, 20, 50, 100];
const ROUTES = { best: "Best route", level: "Level and sell", vaal: "Level and Vaal" };

/** The section switcher: show every section, or just one. */
const SHOW1 = { all: "Everything", combine: "Combine pieces", essence: "Essences", oil: "Oils", exceptional: "Exceptional gem Vaal", gems: "Gem levelling" };
const SHOW2 = { all: "Everything", rune: "Runes", essence: "Essences", emotion: "Liquid emotions", combine: "Combine pieces" };
const poe2 = () => state.game === "poe2";
const SHOW = () => poe2() ? SHOW2 : SHOW1;
/** The picked section, or everything when this game doesn't have it. */
const shown = () => SHOW()[opts.show] ? opts.show : "all";
const opts = {
  show: read("flips.show") || "all",
  min: MINS.includes(Number(read("flips.min"))) ? Number(read("flips.min")) : 10,
  route: ROUTES[read("flips.route")] ? read("flips.route") : "best",
  q: "",
};
const openRows = new Set();

let extra = null, extraErr = null, rootEl = null;

const cur = id => (state.snap.cats.Currency || []).find(x => x.id === id)?.p;
/** Listing / unit counts: whole numbers (num() gives decimals under 10). */
const cnt = v => Math.round(v).toLocaleString("en-US");
const match = n => !opts.q || n.toLowerCase().includes(opts.q.toLowerCase());
const signed = c => (c >= 0 ? "+" : "−") + price(Math.abs(c));
const profitCell = c => c == null ? '<span class="mute">–</span>' : `<b class="${c > 0 ? "up" : c < 0 ? "down" : "flat"}"><i aria-hidden="true" class="ar">${c > 0 ? "▲" : c < 0 ? "▼" : "◆"}</i>${signed(c)}</b>`;
const hiddenNote = (n, what = "rows") => n ? `<p class="small mute">${n} ${what} hidden: fewer than ${opts.min} listings (the "Min listings" setting), too few to buy or sell reliably.</p>` : "";

function gemRows() {
  const min = opts.min, gcp = cur("gcp") ?? 1, vaalOrb = cur("vaal") ?? 1, V = FLIP_VAAL;
  const byName = new Map();
  for (const x of extra.cats.SkillGem || []) { if (!byName.has(x.n)) byName.set(x.n, new Map()); byName.get(x.n).set(x.var, x); }
  const ok = x => x && x.v >= min;
  const rows = [];
  let hidden = 0;
  for (const [n, vs] of byName) {
    if (/^Vaal /.test(n) || !match(n)) continue; // Vaal gems are already corrupted
    let M = 0;
    for (const k of vs.keys()) { const m = /^(\d+)(?:\/20)?$/.exec(k || ""); if (m) M = Math.max(M, +m[1]); }
    if (M < 3) continue;
    const q = M >= 20; // quality matters (and is bought) only for normal gems
    // transfigured: "<base gem> of <x>" where the base gem exists ("Herald of Purity" is not one)
    const kind = /^Awakened /.test(n) ? "Awakened" : /^(Enlighten|Empower|Enhance) Support$/.test(n) ? "Exceptional" : !q ? "" : / of /.test(n) && byName.has(n.split(" of ")[0]) ? "Transfigured" : "";
    const top = vs.get(q ? `${M}/20` : `${M}`), b1 = vs.get("1"), b20 = vs.get("1/20");
    const buys = [];
    if (ok(b1)) buys.push({ how: q ? "level 1 + 20 Gemcutter's" : "level 1", p: b1.p + (q ? 20 * gcp : 0), v: b1.v });
    if (q && ok(b20)) buys.push({ how: "level 1, 20% quality", p: b20.p, v: b20.v });
    if (!top || !(b1 || b20)) continue;
    if (!buys.length || !ok(top)) { hidden++; continue; }
    const buy = buys.sort((a, z) => a.p - z.p)[0];
    // outcome values; thin or missing variants fall back (conservatively) and are flagged
    const out = [];
    const val = (k, fb, note) => { const x = vs.get(k); const use = ok(x); return { k, p: use ? x.p : fb.p, v: x?.v ?? 0, thin: !use, fb: use ? null : fb.k, note }; };
    const floorK = q ? `${M}c` : `${M - 1}c`;
    const floor = ok(vs.get(floorK)) ? { k: floorK, p: vs.get(floorK).p } : { k: "level 1 price", p: Math.min(buy.p, top.p) };
    const same = val(q ? `${M}/20c` : `${M}c`, floor);
    const vaalName = [`Vaal ${n}`, `Vaal ${n.split(" of ")[0]} (${n})`].find(x => byName.has(x));
    let vaal = same;
    if (vaalName) { const x = byName.get(vaalName).get(q ? `${M}/20c` : `${M}c`); vaal = ok(x) ? { k: vaalName, p: x.p, v: x.v } : { ...same, thin: true, fb: same.k, k: vaalName }; }
    const up = val(q ? `${M + 1}/20c` : `${M + 1}c`, { k: same.k, p: same.p });
    const q23 = q ? val(`${M}/23c`, { k: same.k, p: same.p }) : null;
    out.push(["No change", V.same, same]);
    out.push([vaalName ? "Becomes the Vaal gem" : "Vaal version (none: no change)", V.vaal, vaal]);
    out.push([`Level +1 (${M + 1})`, V.up, up]);
    out.push([`Level −1 (${M - 1})`, V.down, { k: floor.k, p: floor.p, v: 0, est: 1 }]);
    if (q) {
      out.push(["Quality up, reaches 23%", V.qUp * V.q23, q23]);
      out.push(["Quality up to 21–22%", V.qUp * (1 - V.q23), { ...same, est: 1 }]);
      out.push(["Quality down", V.qDown, { k: floor.k, p: floor.p, v: 0, est: 1 }]);
    } else out.push(["Quality change", V.qUp + V.qDown, { ...same, est: 1 }]);
    const ev = out.reduce((a, [, w, o]) => a + w * o.p, 0);
    const level = top.p - buy.p, vaalP = ev - vaalOrb - buy.p;
    const profit = opts.route === "level" ? level : opts.route === "vaal" ? vaalP : Math.max(level, vaalP);
    rows.push({ id: "g:" + n, n, kind, M, q, buy, top, it: top, up: vs.get(q ? `${M + 1}/20c` : `${M + 1}c`), q23: q ? vs.get(`${M}/23c`) : null, ev, out, level, vaalP, profit, route: vaalP > level ? "vaal" : "level", vaalOrb, vol: top.v });
  }
  return { rows, hidden };
}

/** Exceptional (Enlighten, Empower, Enhance) and Awakened gems: one Vaal Orb on a max-level gem is a
 *  12.5% shot at level max+1, worth many times the gem. Shown for every liquid gem, profit or not. */
function exceptionalSection({ rows }) {
  const list = rows.filter(r => !r.q).map(r => {
    const hit = r.out[2][2], pHit = FLIP_VAAL.up;
    const miss = (r.ev - pHit * hit.p) / (1 - pHit);
    return { ...r, hit, miss, onTop: r.ev - r.vaalOrb - r.top.p };
  }).sort((a, z) => z.onTop - a.onTop);
  if (!list.length) return "";
  const body = list.map(r => {
    const id = "x:" + r.n, open = openRows.has(id);
    const name = `<span class="c-gem">${esc(r.n)}</span><span class="tag">${r.kind || "max level " + r.M}</span>`;
    const hitCell = r.hit.thin ? `<span class="mute">–</span><small class="warn">${cnt(r.hit.v)} listed, valued as ${esc(r.hit.fb)}</small>` : `${price(r.hit.p)}<small class="mute">${cnt(r.hit.v)} listed</small>`;
    return `<tr><td class="item" data-t="${esc(r.n.toLowerCase())}"><span>${icon(r.top, "SkillGem", 28)}<span><button type="button" class="lnk xp" data-x="${esc(id)}" aria-expanded="${open}"><span class="chev" aria-hidden="true">▶</span> ${name}</button><small class="mp">${profitCell(r.onTop)}</small></span></span></td>
      <td data-v="${r.top.p}">${price(r.top.p)}<small class="mute">level ${r.M}, ${cnt(r.top.v)} listed</small></td>
      <td data-v="${r.hit.thin ? "" : r.hit.p}">${hitCell}<small class="mute">level ${r.M + 1}, 12.5% chance</small></td>
      <td class="opt" data-v="${r.miss}">${price(r.miss)}<small class="mute">average of the other outcomes</small></td>
      <td class="opt" data-v="${r.ev}">${price(r.ev)}</td>
      <td data-v="${r.onTop}">${profitCell(r.onTop)}</td>
      <td class="opt" data-v="${r.vaalP}">${profitCell(r.vaalP)}<small class="mute">from ${price(r.buy.p)}</small></td></tr>
      ${open ? `<tr class="fxrow"><td colspan="7">${gemDetail(r)}</td></tr>` : ""}`;
  }).join("");
  return `<section class="fsec" data-fs="exceptional"><h3 class="fh">Exceptional gem Vaal <span class="mute">a 12.5% shot at one more level</span></h3>
    <p class="lead">Enlighten, Empower and Enhance (and their Awakened versions, plus any other gem with a low level cap) gain a level on 1 Vaal Orb in 8, and a level above the normal maximum sells for many times the gem. <b>Vaal a bought gem</b> is the expected value of one Vaal Orb (${price(cur("vaal") ?? 0)}) on a gem bought at max level, minus the gem and the orb; <b>Level from 1</b> buys it at level 1 instead. A miss leaves a corrupted gem, valued at its own price. Every gem with ${opts.min}+ listings is shown, profitable or not.</p>
    <div class="tbl"><table data-sort-id="flips-exceptional"><thead><tr><th>Gem</th><th>Buy at max level</th><th>Hit: +1 level</th><th class="opt">Miss, average</th><th class="opt">Expected value</th><th${gl("asking")}>Vaal a bought gem</th><th class="opt">Level from 1, then Vaal</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}

function gemSection({ rows, hidden }) {
  const list = rows.filter(r => r.profit > 0).sort((a, z) => z.profit - a.profit);
  const vaalOrb = cur("vaal"), gcp = cur("gcp");
  const dv = x => ` data-v="${x ? x.p : ""}"`;
  const pv = x => x ? `${price(x.p)}<small class="${x.v >= opts.min ? "mute" : "warn"}">${cnt(x.v)} listed${x.v < opts.min ? ", thin" : ""}</small>` : '<span class="mute">–</span>';
  const body = list.map(r => {
    const open = openRows.has(r.id);
    const name = `<span class="c-gem">${esc(r.n)}</span>${r.kind ? `<span class="tag">${r.kind}</span>` : ""}`;
    return `<tr><td class="item" data-t="${esc(r.n.toLowerCase())}"><span>${icon(r.top, "SkillGem", 28)}<span><button type="button" class="lnk xp" data-x="${esc(r.id)}" aria-expanded="${open}"><span class="chev" aria-hidden="true">▶</span> ${name}</button><small class="mp">${profitCell(r.profit)}</small></span></span></td>
      <td class="opt" data-v="${r.buy.p}">${price(r.buy.p)}<small class="mute">${esc(r.buy.how)}</small></td>
      <td${dv(r.top)}>${pv(r.top)}<small class="mute">${r.q ? `${r.M}/20` : `level ${r.M}`}</small></td>
      <td class="opt"${dv(r.up)}>${pv(r.up)}</td>
      <td class="opt"${dv(r.q && r.q23)}>${r.q ? pv(r.q23) : '<span class="mute">n/a</span>'}</td>
      <td data-v="${r.level}">${profitCell(r.level)}</td>
      <td data-v="${r.vaalP}">${profitCell(r.vaalP)}<small class="mute">EV ${price(r.ev)}</small></td>
      <td class="opt" data-v="${r.vol}">${cnt(r.vol)}</td></tr>
      ${open ? `<tr class="fxrow"><td colspan="8">${gemDetail(r)}</td></tr>` : ""}`;
  }).join("");
  return `<p class="lead">Buy a gem at level 1 with no quality, level it, then sell it at 20/20 or Vaal it first. Level 1 cost includes 20 Gemcutter's Prisms (${price(gcp ?? 0)} each) unless a 1/20 gem is cheaper; Awakened and Exceptional gems (Enlighten, Empower, Enhance) top out at their own max level and skip quality. <b>Level and Vaal</b> is the expected value of one Vaal Orb (${price(vaalOrb ?? 0)}) on the finished gem, minus the buy price. Open a gem for the odds. Levelling time is not counted.</p>
    <div class="tbl"><table data-sort-id="flips-gems"><thead><tr><th>Gem</th><th class="opt">Buy</th><th>Sell (max level)</th><th class="opt">+1 level, corrupted</th><th class="opt">23% quality, corrupted</th><th${gl("asking")}>Level and sell</th><th${gl("asking")}>Level and Vaal</th><th class="opt">Finished gems listed</th></tr></thead><tbody>${body || `<tr><td colspan="8" class="mute">No profitable gems at this setting.</td></tr>`}</tbody></table></div>
    <p class="small mute">${list.length} gems with a profit, ranked by profit per gem (${ROUTES[opts.route].toLowerCase()}). Click any column to sort by it.</p>${hiddenNote(hidden, "gems")}`;
}

function gemDetail(r) {
  const rows = r.out.map(([lab, w, o]) => `<tr><td>${esc(lab)}</td><td>${Math.round(w * 1000) / 10}%</td><td>${price(o.p)}</td><td class="mute">${o.est ? "valued as " + esc(o.k) : esc(o.k)}${o.thin ? ` <span class="warn">(thin or not listed, valued as ${esc(o.fb)})</span>` : o.v && !o.est ? ` · ${cnt(o.v)} listed` : ""}</td></tr>`).join("");
  return `<div class="flipx"><p class="small">Vaal Orb on a ${r.q ? `${r.M}/20` : `level ${r.M}`} ${esc(r.n)}: expected value <b>${price(r.ev)}</b>, versus ${price(r.top.p)} selling it uncorrupted (${profitCell(r.ev - r.vaalOrb - r.top.p)} per Vaal Orb used). Outcomes poe.ninja does not price (level ${r.M - 1}${r.q ? ", quality below 20 or at 21–22%" : ", quality changes"}) are valued at the nearest lower variant that has a price.</p>
    <div class="tbl"><table><thead><tr><th>Outcome</th><th>Chance</th><th>Worth</th><th>Priced as</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

/* ---------------- recipes: combine pieces, essence and oil upgrades (latest.json, no extra.json) ---------------- */

/** Pieces that combine into a whole item: [piece, how many, whole]. */
export const COMBINE = [
  ["Simulacrum Splinter", 300, "Simulacrum"],
  ["Timeless Vaal Splinter", 100, "Timeless Vaal Emblem"],
  ["Timeless Eternal Empire Splinter", 100, "Timeless Eternal Emblem"],
  ["Timeless Karui Splinter", 100, "Timeless Karui Emblem"],
  ["Timeless Maraketh Splinter", 100, "Timeless Maraketh Emblem"],
  ["Timeless Templar Splinter", 100, "Timeless Templar Emblem"],
  ["Ritual Splinter", 100, "Ritual Vessel"],
  ["Crescent Splinter", 10, "The Maven's Writ"],
  ["Fracturing Shard", 20, "Fracturing Orb"],
  ["Mirror Shard", 20, "Mirror of Kalandra"],
  ["Alteration Shard", 20, "Orb of Alteration"],
];
/** 3 of a tier → 1 of the next (essences: same kind, vendor recipe; oils: Cassia). */
export const ESSENCE_TIERS = ["Whispering", "Muttering", "Weeping", "Wailing", "Screaming", "Shrieking", "Deafening"];
export const OIL_TIERS = ["Clear", "Sepia", "Amber", "Verdant", "Teal", "Azure", "Indigo", "Violet", "Crimson", "Black", "Opalescent", "Silver", "Golden"];

function findItem(n) {
  for (const [c, list] of Object.entries(state.snap.cats)) { const it = list.find(x => x.n === n); if (it) return { c, it }; }
  return null;
}

/** Every recipe of a section that has prices: {ins: [{c, it, k}], B, cost, profit, ret, thin}. */
function recipeRows(kind) {
  if (poe2()) return RECIPES2[kind].map(([ins, out]) => recipeRow(ins, out)).filter(Boolean);
  const pairs = [];
  if (kind === "combine") for (const [a, k, b] of COMBINE) pairs.push([a, k, b]);
  if (kind === "essence") for (const it of state.snap.cats.Essence || []) {
    const [tier, ...rest] = it.n.split(" "), i = ESSENCE_TIERS.indexOf(tier);
    if (i >= 0 && i < ESSENCE_TIERS.length - 1) pairs.push([it.n, 3, [ESSENCE_TIERS[i + 1], ...rest].join(" ")]);
  }
  if (kind === "oil") OIL_TIERS.slice(0, -1).forEach((t, i) => pairs.push([`${t} Oil`, 3, `${OIL_TIERS[i + 1]} Oil`]));
  return pairs.map(([a, k, b]) => recipeRow([[a, k]], b)).filter(Boolean);
}
function recipeRow(inputs, out) {
  const ins = inputs.map(([n, k]) => ({ ...findItem(n), k })), B = findItem(out);
  if (!B || !(B.it.p > 0) || ins.some(x => !(x.it?.p > 0)) || !match([...inputs.map(x => x[0]), out].join(" "))) return null;
  const cost = ins.reduce((a, x) => a + x.k * x.it.p, 0), profit = B.it.p - cost;
  return { ins, B, cost, profit, ret: profit / cost, thin: [...ins, B].some(x => !liquid(x.it, x.c)) };
}

function recipeTable(kind, title, sub, note) {
  const all = recipeRows(kind), list = all.filter(r => r.profit > 0).sort((a, z) => (poe2() ? a.thin - z.thin : 0) || z.ret - a.ret);   // PoE2: the ones you can actually fill come first
  const vol = (x) => `${cnt(x.it.v)}${M().sym} traded`, floor = M().base(Math.round(TH().liquid));
  const least = xs => xs.reduce((a, b) => b.it.v < a.it.v ? b : a);   // the input that is hardest to buy
  const body = list.map(r => `<tr>
      <td class="item" data-t="${esc(r.B.it.n.toLowerCase())}"><span>${icon(r.B.it, r.B.c, 28)}<span>${itemLink(r.B.c, r.B.it)}${r.thin ? ' <span class="thin" tabindex="0" data-tip="Input or output trades under ${floor} a day: hard to buy or sell in bulk.">rarely traded</span>' : ""}<small class="mute">from ${r.ins.map(x => `${x.k} × ${itemLink(x.c, x.it)}`).join(" + ")}</small><small class="mp">${profitCell(r.profit)}</small></span></span></td>
      <td data-v="${r.cost}">${price(r.cost)}<small class="mute">${r.ins.map(x => `${x.k} × ${price(x.it.p)}`).join(" + ")}</small></td>
      <td data-v="${r.B.it.p}">${price(r.B.it.p)}</td>
      <td data-v="${r.profit}">${profitCell(r.profit)}</td>
      <td data-v="${r.ret}"><b class="up">+${Math.round(r.ret * 100)}%</b></td>
      <td class="opt" data-v="${least(r.ins).it.v}">${vol(least(r.ins))}</td>
      <td class="opt" data-v="${r.B.it.v}">${vol(r.B)}</td></tr>`).join("");
  const losers = all.length - list.length;
  return `<section class="fsec" data-fs="${kind}"><h3 class="fh">${title} <span class="mute">${sub}</span></h3><p class="lead">${note}</p>
    <div class="tbl"><table data-sort-id="flips-${kind}"><thead><tr><th>Makes</th><th>Cost</th><th>Sells for</th><th${poe2() ? "" : gl("asking")}>Profit per craft</th><th>Return</th><th class="opt">Input traded</th><th class="opt">Output traded</th></tr></thead><tbody>${body || `<tr><td colspan="7" class="mute">${all.length ? "Nothing profitable right now." : "No prices for these yet."}</td></tr>`}</tbody></table></div>
    <p class="small mute">${list.length} profitable, ranked by return${losers ? `; ${losers} more lose money and are hidden` : ""}. "Traded" is ${M().name} traded on the currency exchange per day.</p></section>`;
}

function recipeSection() {
  if (poe2()) return recipeTable("rune", "Runes", "3 → 1 of the next tier", "Three of the same rune make one of the next tier at the Forgemaster's Bench (called the Reforging Bench before 1.0): Lesser → normal → Greater. It stops there: Greater runes don't become Perfect.")
    + recipeTable("essence", "Essences", "3 → 1 of the next tier", "Three of the same essence make one of the next tier at the same bench: Lesser → normal → Greater. Perfect essences can't be made this way.")
    + recipeTable("emotion", "Liquid emotions", "3 → 1 of the next", "Three of the same emotion make one of the next, in this order: Ire → Guilt → Greed → Paranoia → Envy → Disgust → Despair → Fear → Suffering → Isolation.")
    + recipeTable("combine", "Combine pieces", "buy the pieces, sell the whole", "300 Simulacrum splinters make a Simulacrum, 10 shards make an orb, and an Origin Spark and an Origin Cradle combine into an Origin Core at the Tower of Origins.");
  return recipeTable("combine", "Combine pieces", "buy splinters or shards, sell the whole", "Splinters and shards combine by stacking them in your inventory: 100 Timeless splinters make an emblem, 300 Simulacrum splinters a Simulacrum, 10 Crescent splinters a Maven's Writ, 20 shards an orb.")
    + recipeTable("essence", "Essence upgrades", "3 → 1 of the next tier", "Sell 3 essences of the same kind and tier to any vendor for 1 of the next tier.")
    + recipeTable("oil", "Oil upgrades", "3 → 1 at Cassia", "Cassia combines 3 oils of one colour into 1 of the next (Clear → Sepia → … → Silver → Golden). Check in game where her upgrade is offered this league.");
}

/* ---------------- tab ---------------- */

const sel = (id, map, cur, label) => `<label><span>${label}</span><select id="${id}">${Object.entries(map).map(([k, v]) => `<option value="${esc(k)}"${String(k) === String(cur) ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;

function section() {
  if (extraErr) return `<section class="fsec" data-fs="gems exceptional"><p class="note">Could not load gem prices (data/extra.json): ${esc(extraErr)}</p></section>`;
  if (!extra) return `<section class="fsec" data-fs="gems exceptional"><p class="small mute">Loading gem prices (a few MB)…</p></section>`;
  const data = gemRows();
  return exceptionalSection(data) + `<section class="fsec" data-fs="gems"><h3 class="fh">Gem levelling <span class="mute">level, then sell or Vaal</span></h3>` + gemSection(data) + "</section>";
}

function startLoad() {
  if (poe2() || extra || extraErr) return;   // PoE2 has recipes only: no big gem file
  loadExtra().then(x => { extra = x; }, e => { extraErr = e.message; }).then(() => { if (state.tab === "flips" && rootEl?.isConnected) redraw(); });
}

function redraw() {
  const r = rootEl?.querySelector("#frec"); if (r) r.innerHTML = recipeSection();
  const el = rootEl?.querySelector("#flist"); if (el) el.innerHTML = section();
  showSections();
}
/** Hide every section but the picked one (or none, for "Everything"); the gem settings only show for gem sections. */
function showSections() {
  if (!rootEl) return;
  const show = shown();
  rootEl.querySelectorAll("[data-fs]").forEach(s => { s.hidden = show !== "all" && !s.dataset.fs.split(" ").includes(show); });
  rootEl.querySelectorAll("[data-show]").forEach(b => b.setAttribute("aria-pressed", b.dataset.show === show));
  rootEl.querySelectorAll(".gemopt").forEach(l => { l.hidden = show !== "all" && show !== "gems" && show !== "exceptional"; });
}

export default {
  id: "flips",
  label: "Flips",
  render() {
    startLoad();
    const two = poe2();
    return `<div class="eyebrow">Flips <span class="mute">${two ? "buy cheap items, combine them, sell the result" : "recipes and gems"}</span></div>
      <div class="seg fshow" role="group" aria-label="Show">${Object.entries(SHOW()).map(([k, v]) => `<button type="button" data-show="${k}" aria-pressed="${k === shown()}">${esc(v)}</button>`).join("")}</div>
      <div class="bctl controls">
        ${two ? "" : `<span class="gemopt">${sel("froute", ROUTES, opts.route, "Profit from")}</span>
        <span class="gemopt">${sel("fmin", Object.fromEntries(MINS.map(m => [m, m + "+ listings"])), opts.min, "Min listings")}</span>`}
        <label><span>Search</span><input id="fq" type="search" placeholder="${two ? "Item name" : "Item or gem name"}" value="${esc(opts.q)}" autocomplete="off"></label>
      </div><div id="frec" class="flipsec">${recipeSection()}</div>${two ? `
      <p class="small mute">Prices are averages from the in-game currency exchange. A bulk order moves the price against you, and every order costs gold, which isn't counted: treat each profit as a ceiling. The time range does not apply here.</p>` : `<div id="flist" class="flipsec">${section()}</div>
      <p class="small mute">Prices are poe.ninja asking prices${extra ? `, pulled ${ago(extra.t)}` : ""}: real sales land lower, so treat each profit as a ceiling. Gems whose level 1 or finished version has fewer than ${opts.min} listings are hidden (the "Min listings" setting; poe.ninja itself leaves out anything under 3). Prices only, no trend: the time range does not apply here.</p>`}`;
  },
  mount(root) {
    rootEl = root;
    const on = (id, fn) => { const el = root.querySelector("#" + id); if (el) el.onchange = e => { fn(e.target.value); redraw(); }; };
    on("froute", v => { opts.route = v; store("flips.route", v); });
    on("fmin", v => { opts.min = Number(v); store("flips.min", v); });
    const q = root.querySelector("#fq");
    let tmr;
    q.oninput = () => { clearTimeout(tmr); tmr = setTimeout(() => { opts.q = q.value.trim(); redraw(); }, 150); };
    root.querySelectorAll("[data-show]").forEach(b => b.onclick = () => { opts.show = b.dataset.show; store("flips.show", opts.show); showSections(); });
    showSections();
    root.querySelector("#flist")?.addEventListener("click", e => {
      const b = e.target.closest("button.xp"); if (!b) return;
      const id = b.dataset.x; openRows.has(id) ? openRows.delete(id) : openRows.add(id);
      redraw();
    });
  },
};
