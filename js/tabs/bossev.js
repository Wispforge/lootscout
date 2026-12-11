// Bosses: entry cost and drop prices over the window (no profit per kill: drop rates aren't public).
import { BOSSES_DATA, SOURCES, VISCERA_SRC, dropsOf } from "../bossdata.js";
import { BOSSES_DATA2, SOURCES2 } from "../bossdata2.js";
import { state } from "../state.js";
import { adjusted, changes, clamp, isStash, liquid } from "../metrics.js";
import { esc, pct, price, amt, icon, spark, itemRows } from "../ui.js";
import { registerPanel, openPanel, wireRows } from "../detail.js";
import { clearSorts } from "../sort.js";
import { gl } from "../glossary.js";

const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };

const opts = { sort: read("bosses.sort") || "gap", tier: read("bosses.tier") || "all" };
const SORTS = { gap: "Loot vs entry (best first)", drops: "Loot price change", entry: "Entry price change", cost: "Entry cost", name: "Name" };
const poe2 = () => state.game === "poe2";
const bosses = () => poe2() ? BOSSES_DATA2 : BOSSES_DATA;
const bossOf = id => bosses().find(x => x.id === id);
const TIERS = { all: "All bosses", pinnacle: "Pinnacle", uber: "Uber", other: "Other" };

/** Priced item by name: boss rows (uniques, gems, viscera) first, then farm categories. Never
 *  divination cards: some share a name with a unique (Choking Guilt). */
function lookup(name) {
  for (const src of [state.snap.boss || {}, state.snap.cats]) for (const c in src) {
    if (c === "DivinationCard") continue;
    const it = src[c].find(i => i.n === name);
    if (it) return { c, it };
  }
  return null;
}
const rowOf = name => { const x = lookup(name); return x ? { ...x, s: adjusted(x.c, x.it) } : { n: name }; };

/** Drop price index, start of window = 1: drops weighted like a farm basket (√(price × listings),
 *  no item above 40% with 3+ items). Thin items (<10 listings) get no weight. */
function dropIndex(rows) {
  const used = rows.filter(r => r.s && liquid(r.it, r.c)).map(r => ({ r, w: Math.sqrt(r.it.p * (isStash(r.c) ? r.it.v : Math.max(1, r.it.v / r.it.p))) }));
  if (!used.length) return null;
  let total = used.reduce((a, x) => a + x.w, 0);
  if (used.length > 2) { const cap = total * .4; used.forEach(x => x.w = Math.min(x.w, cap)); total = used.reduce((a, x) => a + x.w, 0); }
  return state.tl.pts.map((_, i) => used.reduce((a, x) => a + x.w * Math.min(4, x.r.s[i] / x.r.s[0]), 0) / total);
}

function compute(b) {
  const d = dropsOf(b);
  const entry = b.entry.map(([n, q]) => ({ ...rowOf(n), q }));
  const entryOk = entry.every(e => e.it);
  const cost = entryOk ? entry.reduce((a, e) => a + e.it.p * e.q, 0) : null;
  const es = entryOk && entry.every(e => e.s) ? state.tl.pts.map((_, i) => entry.reduce((a, e) => a + e.q * e.s[i], 0)) : null;
  const drops = [...d.drops, ...d.extra].map(rowOf);
  const viscera = b.viscera ? rowOf(b.viscera) : null;
  const di = dropIndex(drops.filter(r => r.it));
  const ech = es ? changes(es) : {}, dch = di ? changes(di) : {};
  const gap = es && di ? clamp((1 + dch.long) / (1 + ech.long) - 1) : null;
  return { b, d, entry, cost, es, ech, drops, viscera, di, dch, gap, unpriced: drops.filter(r => !r.it).map(r => r.n) };
}

const srcLinks = keys => keys.map(k => { const s = (poe2() ? SOURCES2 : SOURCES)[k]; return s ? `<a href="${esc(s.u)}" target="_blank" rel="noopener" title="${esc(s.t)}">${esc(s.t)}</a>` : esc(k); }).join(" · ");

function gapText(r) {
  if (r.gap == null) return '<span class="mute">not enough history</span>';
  const g = r.gap;
  return `${pct(g)}<small>${g > .015 ? "loot getting pricier" : g < -.015 ? "entry getting pricier" : "moving together"}</small>`;
}

function detail(r) {
  const b = r.b, L = state.tl.labels, carry = read("bossev.carry." + b.id) || "";
  const priced = rows => rows.filter(x => x.it).sort((a, z) => z.it.p - a.it.p);
  return `<div class="detail">
    <div class="bgrid">
      <div><small>Entry price, last ${L.long}</small><p>${r.es ? pct(r.ech.short) + ` <span class="mute">${L.short}</span> · ` + pct(r.ech.mid) + ` <span class="mute">${L.mid}</span> · ` + pct(r.ech.long) + ` <span class="mute">${L.long}</span>` : '<span class="mute">no history</span>'}</p>${b.entryNote ? `<p class="small mute">${esc(b.entryNote)}</p>` : ""}</div>
      <div><small>Loot prices, last ${L.long}</small><p>${r.di ? pct(r.dch.short) + ` <span class="mute">${L.short}</span> · ` + pct(r.dch.mid) + ` <span class="mute">${L.mid}</span> · ` + pct(r.dch.long) + ` <span class="mute">${L.long}</span>` : '<span class="mute">no regularly traded drops with history</span>'}</p></div>
      <label class="carry"><small>Solo carry price (your note)</small><input type="text" data-carry="${esc(b.id)}" value="${esc(carry)}" placeholder="e.g. 12 div per kill" maxlength="120" autocomplete="off"><span class="small mute">Saved in this browser only.</span></label>
    </div>
    <h4 class="sub">Entry</h4>${itemRows(r.entry.filter(e => e.it))}
    ${r.entry.some(e => !e.it) ? `<p class="small warn">Not priced: ${r.entry.filter(e => !e.it).map(e => esc(e.n)).join(", ")}.</p>` : ""}
    <p class="small mute">Needs ${r.entry.map(e => `${e.q}× ${esc(e.it?.n || e.n)}`).join(", ")}${r.cost != null ? ` · ${price(r.cost)} now` : ""}.${b.entrySrc?.length ? " Source: " + srcLinks(b.entrySrc) : ""}</p>
    <h4 class="sub">Drops</h4>${priced(r.drops).length ? itemRows(priced(r.drops)) : '<p class="small mute">None of the listed drops is priced on poe.ninja.</p>'}
    ${r.unpriced.length ? `<p class="small mute">Not priced on poe.ninja: ${r.unpriced.map(esc).join(", ")}.</p>` : ""}
    ${b.note ? `<p class="small mute">${esc(b.note)}</p>` : ""}
    <p class="small mute">Drop list source: ${srcLinks(r.d.src)}</p>
    ${r.viscera?.it ? `<h4 class="sub">With a Grim Fate</h4>${itemRows([r.viscera])}<p class="small mute">Viscera drop only when the boss has a Grim Fate; priced at the median of its mod variants. Source: ${srcLinks(VISCERA_SRC)}</p>` : ""}
  </div>`;
}

const BOSS_TAB = {
  id: "bossev",
  label: "Bosses",
  render() {
    const L = state.tl.labels;
    const rows = bosses().filter(b => poe2() || opts.tier === "all" || b.tier === opts.tier).map(compute);
    const key = { gap: r => r.gap, drops: r => r.dch.long, entry: r => r.ech.long, cost: r => r.cost }[opts.sort];
    rows.sort(key ? (a, z) => (key(z) ?? -Infinity) - (key(a) ?? -Infinity) : (a, z) => a.b.name.localeCompare(z.b.name));
    const sel = (id, map, cur, label) => `<label><span>${label}</span><select id="${id}">${Object.entries(map).map(([k, v]) => `<option value="${k}"${k === cur ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
    return `<div class="fmain"><div class="eyebrow">Bosses <span class="mute">loot vs entry, last ${L.long}</span></div>
  <p class="lead"><b>Loot vs entry</b> above 0% means the boss's drops got pricier than what it costs to enter, so running it pays better than it did ${L.long} ago. Prices only: drop rates are not public, so this is not profit per kill. Pick a boss for every entry item and drop.</p>
  <div class="bctl controls">${sel("bsort", SORTS, opts.sort, "Sort by")}${poe2() ? "" : sel("btier", TIERS, opts.tier, "Show")}</div>
  <div class="list bev"><div class="lhead"><span>Boss</span><span class="opt tdh">Top drops</span><span class="r">Entry cost</span><span class="r">Entry, last ${L.long}</span><span class="r">Loot, last ${L.long}</span><span class="r"${gl("entryvs")}>Loot vs entry</span></div>
  ${rows.map(r => {
      const b = r.b, top = r.drops.filter(x => x.it).sort((a, z) => z.it.p - a.it.p).slice(0, 3);
      const carry = read("bossev.carry." + b.id);
      return `<div class="lr br" data-row="boss:${esc(b.id)}" role="button" tabindex="0" aria-label="${esc(b.name)}: open its entry and drops">
      <span class="n nm"><span class="stk">${top.map(t => icon(t.it, t.c, 34)).join("")}</span><span style="min-width:0"><b>${esc(b.name)}</b><small><span class="tier ${b.tier}">${b.tier}</span><span class="cnote">${carry ? " · carry: " + esc(carry) : ""}</span></small></span></span>
      <span class="td opt" data-v="${top[0] ? top[0].it.p : ""}">${top.slice(0, 2).map(t => `<span class="tdi">${icon(t.it, t.c, 20)}<span class="tdn">${esc(t.it.n)}</span><span class="tdp">${price(t.it.p)}${t.it.unid ? " unid" : ""}</span></span>`).join("") || '<span class="mute">–</span>'}</span>
      <span class="r" data-l="Entry cost">${r.cost != null ? price(r.cost) : '<span class="warn">not priced</span>'}<small>${r.entry.map(e => icon(e.it || {}, e.c, 16)).join("")}</small></span>
      <span class="r sp" data-l="Entry, last ${L.long}"><span>${pct(r.ech.long)}${r.es ? amt(r.es, "long") : ""}</span>${spark(r.es, b.name + " entry", 110, 26, r.ech.long)}</span>
      <span class="r sp" data-l="Loot, last ${L.long}">${pct(r.dch.long)}${spark(r.di, b.name + " drop prices", 110, 26, r.dch.long)}</span>
      <span class="r gap" data-l="Loot vs entry">${gapText(r)}</span></div>`;
    }).join("")}</div>
  <p class="small mute">${poe2() ? `Prices from poe.ninja: uniques at the uncorrupted, most listed version. Drop lists come from the game's own data (PoE2DB) as of 1.0's launch day. Atziri (fought in her temple, no ticket to buy) and Zarokh (the Trial of the Sekhemas, its ticket isn't priced) are left out.` : `Prices from poe.ninja: uniques at the unlinked, uncorrupted variant, except those sold unidentified (tagged <b>unid</b>: Forbidden Flame/Flesh and the unique jewels), priced from unidentified listings on the official trade site; gems at level 1, no quality; viscera at the median of their mod variants.`}</p></div>`;
  },
  mount(root) {
    const rerender = () => { root.innerHTML = this.render(); this.mount(root); };
    root.querySelector("#bsort").onchange = e => { opts.sort = e.target.value; store("bosses.sort", opts.sort); clearSorts(); rerender(); };
    const bt = root.querySelector("#btier"); if (bt) bt.onchange = e => { opts.tier = e.target.value; store("bosses.tier", opts.tier); rerender(); };
    // a boss opens in the detail drawer, like a farm (js/detail.js registerPanel below)
    root.querySelectorAll(".bev [data-row]").forEach(el => el.addEventListener("click", ev => {
      openPanel("boss", el.dataset.row.slice(5));
    }));
    wireRows(root);
  },
};

registerPanel("boss", {
  title: id => bossOf(id)?.name || id,
  exists: id => !!bossOf(id),
  render(id) {
    const r = compute(bossOf(id)), b = r.b, top = r.drops.filter(x => x.it).sort((a, z) => z.it.p - a.it.p).slice(0, 3);
    return {
      head: `<div class="pt"><span class="stk">${top.map(t => icon(t.it, t.c, 34)).join("")}</span><div><h2 id="ptitle" class="fname">${esc(b.name)}</h2><p class="small mute"><span class="tier ${b.tier}">${b.tier}</span> · entry now ${r.cost != null ? price(r.cost) : "not priced"} · loot vs entry ${r.gap != null ? pct(r.gap) : "–"}</p></div></div>`,
      html: detail(r),
    };
  },
  mount: el => bindCarry(el),
});

function bindCarry(el) {
  el.querySelectorAll("input[data-carry]").forEach(inp => inp.addEventListener("input", () => {
    const v = inp.value.trim();
    store("bossev.carry." + inp.dataset.carry, v);
    const n = document.querySelector(`#view [data-row="boss:${CSS.escape(inp.dataset.carry)}"] .cnote`);
    if (n) n.textContent = v ? " · carry: " + v : "";
  }));
}

export default BOSS_TAB;
