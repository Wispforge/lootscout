// Pulls prices from poe.ninja and writes data/latest.json, an hourly history
// snapshot and any missing item icons. Run by .github/workflows/fetch.yml.
// Node 20+, no dependencies. See CLAUDE.md for the data layout.
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bossItemNames, UNID } from "../js/bossdata.js";
import { BOSSES_DATA2 } from "../js/bossdata2.js";
import { WATCH } from "../js/investdata.js";
import { WATCH2 } from "../js/investdata2.js";
import { GAMES, BOSS2, pickLeague } from "../js/games.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = GAMES.poe1.api;
const CDN = "https://web.poecdn.com";
// Identify the bot to poe.ninja and the trade site (GGG asks API users to): the site's URL and, if set,
// a contact (repo variable FETCH_CONTACT). Only those servers see this, not visitors.
const UA = `Mozilla/5.0 (compatible; lootscout-bot/1.0${process.env.SITE_URL ? "; +" + process.env.SITE_URL : ""}${process.env.FETCH_CONTACT ? "; contact: " + process.env.FETCH_CONTACT : ""})`;
const GAP_MS = 1500;          // between poe.ninja requests
const TRADE = "https://www.pathofexile.com/api/trade";
const TRADE_SEARCH_GAP_MS = 12000; // trade search allows 30 per 5 min per IP: stay well under
const TRADE_FETCH_GAP_MS = 2500;
const ICON_GAP_MS = 150;      // between icon downloads (CDN)
const ICON_LIMIT = Number(process.env.ICON_LIMIT ?? 600); // new icons per run

// Farm categories (js/games.js): full detail, used by every tab today.
export const EXCHANGE = GAMES.poe1.EX;
export const STASH = GAMES.poe1.ST;
// Stored for later features. Kept slim: no duplicates by name are merged, variants kept.
export const EXTRA = ["SkillGem", "UniqueWeapon", "UniqueArmour", "UniqueAccessory", "UniqueJewel", "UniqueFlask", "UniqueRelic", "ClusterJewel", "BaseType", "ForbiddenJewel", "ValdoMap", "IncursionTemple"];
// Bosses tab only (js/bossdata.js): one row per name, the median of all mod variants.
export const BOSS_ONLY = ["Viscera"];
// Extra items below this many listings are dropped (thousands of 1-listing gem variants otherwise).
const EXTRA_MIN_LISTINGS = 3;

const sleep = ms => new Promise(r => setTimeout(r, ms));
let last = 0;
async function polite(gap) { const wait = last + gap - Date.now(); if (wait > 0) await sleep(wait); last = Date.now(); }

async function getJson(url, tries = 4) {
  let err;
  for (let i = 0; i < tries; i++) {
    await polite(GAP_MS);
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
      if (res.ok) return await res.json();
      err = new Error(`HTTP ${res.status}`);
      if (res.status === 404 || res.status === 400) break; // no point retrying
      const ra = Number(res.headers.get("retry-after"));
      await sleep(ra > 0 ? ra * 1000 : 3000 * 3 ** i);
    } catch (e) { err = e; await sleep(3000 * 3 ** i); }
  }
  throw err;
}

// Round to 4 significant digits to keep files small.
const r4 = v => (v == null || !isFinite(v)) ? null : Number(Number(v).toPrecision(4));
const r1 = v => (v == null || !isFinite(v)) ? null : Math.round(v * 10) / 10;
const iconUrl = u => !u ? null : u.startsWith("http") ? u : CDN + u;

/** scale: PoE2 passes exalted per divine (its exchange prices and volumes are in divines); PoE1 1. */
function parseExchange(j, scale = 1) {
  const items = new Map((j.items || []).map(i => [i.id, i]));
  return (j.lines || []).map(l => {
    const it = items.get(l.id) || {};
    return { id: l.id, n: it.name || l.id, p: r4(l.primaryValue * scale), v: Math.round((l.volumePrimaryValue || 0) * scale), s: (l.sparkline?.data || []).map(r1), icon: iconUrl(it.image) };
  }).filter(x => x.p > 0);
}
/** poe.ninja has no art for divination cards: GGG's picture of each, by card id (scripts/cardart.json, made by cards.mjs). */
let cardArt = {};
try { cardArt = JSON.parse(await readFile(path.join(ROOT, "scripts/cardart.json"), "utf8")); } catch (e) { console.warn("No card art list: " + e.message); }
const withCardArt = list => list.map(x => !x.icon && cardArt[x.id] ? { ...x, icon: `${CDN}/image/divination-card/${cardArt[x.id]}.png` } : x);

/** Viscera: every mod is its own line; keep one row per name at the median price, listings summed. */
function parseByNameMedian(j) {
  const m = new Map();
  for (const l of j.lines || []) if (l.chaosValue > 0) { const a = m.get(l.name) || { n: l.name, ps: [], v: 0, icon: iconUrl(l.icon) }; a.ps.push(l.chaosValue); a.v += l.listingCount || 0; m.set(l.name, a); }
  return [...m.values()].map(a => { const ps = a.ps.sort((x, y) => x - y), k = ps.length >> 1; return { id: a.n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), n: a.n, p: r4(ps.length % 2 ? ps[k] : (ps[k - 1] + ps[k]) / 2), v: a.v, icon: a.icon }; });
}

/** The variant the Bosses tab prices: unlinked, uncorrupted, lowest gem level/quality, then most listed. */
function bossVariant(list) {
  const score = x => [x.lk ? 1 : 0, x.cor ? 1 : 0, x.gl ?? 0, x.gq ?? 0, -x.v];
  return [...list].sort((a, b) => { const A = score(a), B = score(b); for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return A[i] - B[i]; return 0; })[0];
}

function parseStash(j, mergeByName) {
  const out = [];
  const byName = new Map();
  for (const l of j.lines || []) {
    const x = { id: l.detailsId || String(l.id), n: l.name, p: r4(l.chaosValue), v: l.listingCount || 0, s: ((l.sparkLine || l.sparkline)?.data || []).map(r1), icon: iconUrl(l.icon) };
    if (l.variant) x.var = l.variant;
    if (l.baseType && l.baseType !== l.name && !mergeByName) x.base = l.baseType;
    if (l.links) x.lk = l.links;
    if (l.gemLevel != null) { x.gl = l.gemLevel; x.gq = l.gemQuality ?? 0; if (l.corrupted) x.cor = 1; }
    if (!(x.p > 0)) continue;
    if (mergeByName) { // farm categories: one row per name, keep the most listed variant
      const old = byName.get(x.n);
      if (!old || x.v > old.v) byName.set(x.n, x);
    } else if (x.v >= EXTRA_MIN_LISTINGS) out.push(x);
  }
  return mergeByName ? [...byName.values()] : out;
}

/* ---- Unidentified prices (js/bossdata.js UNID) ----
 * poe.ninja prices uniques identified; items sold unidentified (Forbidden Flame/Flesh, unique jewels)
 * are priced here from the official trade site: search name + base, unidentified, instant buyout,
 * cheapest first; price = median of the 3rd–10th cheapest listings (skips the lowest two, often
 * price-fixers), in chaos via poe.ninja currency rates. One search at a time, 12 s apart, honouring
 * Retry-After. On failure the previous unid price is kept (marked old) or the poe.ninja price stays.
 * The row gets id "<id>-unid" so its history never mixes with identified prices. */
async function tradeJson(url, body, gap) {
  for (let i = 0; i < 3; i++) {
    await polite(gap);
    const res = await fetch(url, { method: body ? "POST" : "GET", headers: { "User-Agent": UA, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (res.ok) return res.json();
    if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}`);
    const ra = Number(res.headers.get("retry-after"));
    if (ra > 120) throw new Error(`rate limited for ${ra} s`);
    await sleep((ra > 0 ? ra : 20) * 1000);
  }
  throw new Error("trade site kept refusing");
}
async function unidPrices(boss, league, cats, prevBoss) {
  const rate = Object.fromEntries((cats.Currency || []).map(x => [x.id, x.p])); rate.chaos = 1;
  const want = UNID.map(n => { for (const c in boss) { const x = boss[c].find(r => r.n === n); if (x) return [c, x]; } return null; }).filter(Boolean);
  let broken = null;
  for (const [c, x] of want) {
    const prev = (prevBoss[c] || []).find(r => r.id === x.id + "-unid");
    try {
      if (broken) throw broken;
      if (!x.base) throw new Error("no base type");
      const q = { query: { status: { option: "securable" }, name: x.n, type: x.base, filters: { misc_filters: { filters: { identified: { option: "false" } } } } }, sort: { price: "asc" } };
      const s = await tradeJson(`${TRADE}/search/${encodeURIComponent(league)}`, q, TRADE_SEARCH_GAP_MS);
      let ps = [];
      if (s.result?.length) {
        const f = await tradeJson(`${TRADE}/fetch/${s.result.slice(0, 10).join(",")}?query=${s.id}`, null, TRADE_FETCH_GAP_MS);
        ps = (f.result || []).map(r => r?.listing?.price).filter(p => p && rate[p.currency] && p.amount > 0).map(p => p.amount * rate[p.currency]).sort((a, b) => a - b);
      }
      const use = ps.length >= 5 ? ps.slice(2) : ps;
      if (!use.length) throw new Error("no unidentified listings");
      const k = use.length >> 1, med = use.length % 2 ? use[k] : (use[k - 1] + use[k]) / 2;
      Object.assign(x, { idp: x.p, id: x.id + "-unid", p: r4(med), v: s.total, unid: 1 });
      delete x.s; // poe.ninja's sparkline is for the identified price
      console.log(`  unid ${x.n}: ${x.p}c (${s.total} listed)`);
    } catch (e) {
      if (/HTTP 403|rate limited|refusing/.test(e.message)) broken = e; // stop asking for this run
      console.warn(`  unid ${x.n}: ${e.message}${prev ? ", keeping previous" : ", identified price shown"}`);
      if (prev) Object.assign(x, { idp: x.p, id: prev.id, p: prev.p, v: prev.v, unid: 1, old: 1 }), delete x.s;
    }
  }
}

async function exists(p) { try { await access(p); return true; } catch { return false; } }
async function readJson(p, fallback) { try { return JSON.parse(await readFile(p, "utf8")); } catch { return fallback; } }
async function writeJson(p, obj) { await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, JSON.stringify(obj)); }

/** Downloads icons not seen before (data/icons.json: url -> file name), categories in `order` first, at
 *  most ICON_LIMIT per run across both games; then swaps each row's icon URL for its file stem `i`. */
let iconBudget = ICON_LIMIT;
async function downloadIcons(cats, order, deadline = Infinity) {
  const iconsPath = path.join(ROOT, "data/icons.json");
  const icons = await readJson(iconsPath, {});   // url -> file name
  const want = [];
  for (const t of order) for (const x of cats[t] || []) if (x.icon && !icons[x.icon] && !want.includes(x.icon)) want.push(x.icon);
  let got = 0;
  for (const u of want.slice(0, Math.max(0, iconBudget))) {
    if (Date.now() > deadline) break;
    const file = createHash("sha1").update(u).digest("hex").slice(0, 12) + ".png";
    const dest = path.join(ROOT, "icons", file);
    try {
      if (!(await exists(dest))) {
        await polite(ICON_GAP_MS);
        const res = await fetch(u, { headers: { "User-Agent": UA } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await mkdir(path.dirname(dest), { recursive: true });
        await writeFile(dest, Buffer.from(await res.arrayBuffer()));
      }
      icons[u] = file; got++;
    } catch (e) { console.warn(`  icon failed ${u}: ${e.message}`); }
  }
  iconBudget -= got;
  console.log(`Icons: ${got} new, ${Math.max(0, want.length - got)} left for later runs`);
  await writeJson(iconsPath, icons);
  for (const t in cats) for (const x of cats[t]) { const f = x.icon && icons[x.icon]; if (f) x.i = f.replace(/\.png$/, ""); delete x.icon; if (!x.s?.length) delete x.s; }
}

/* ======================= Path of Exile 1 ======================= */
async function poe1() {
  const started = new Date();
  const idx = await getJson(`${API}/data/index-state`);
  const lg = pickLeague("poe1", idx);
  const league = lg.name, slug = lg.url || league.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  console.log(`League: ${league} (${slug})`);

  const prevLatest = await readJson(path.join(ROOT, "data/latest.json"), null);
  const prevExtra = await readJson(path.join(ROOT, "data/extra.json"), null);
  const same = x => x?.league === league;
  const prev = { cats: { ...(same(prevExtra) ? prevExtra.cats : {}), ...(same(prevLatest) ? { ...prevLatest.boss, ...prevLatest.cats } : {}) } };
  const cats = {}, failed = [];
  const jobs = [...EXCHANGE.map(t => ["exchange", t]), ...STASH.map(t => ["stash", t]), ...EXTRA.map(t => ["extra", t]), ...BOSS_ONLY.map(t => ["boss", t])];
  for (const [kind, t] of jobs) {
    const L = encodeURIComponent(league);
    const url = kind === "exchange" ? `${API}/economy/exchange/current/overview?league=${L}&type=${t}` : `${API}/economy/stash/current/item/overview?league=${L}&type=${t}`;
    try {
      const j = await getJson(url);
      const list = kind === "exchange" ? parseExchange(j) : kind === "boss" ? parseByNameMedian(j) : parseStash(j, kind === "stash");
      if (list.length) cats[t] = t === "DivinationCard" ? withCardArt(list) : list;
      console.log(`  ${t}: ${list.length}`);
    } catch (e) {
      failed.push(t);
      console.warn(`  ${t}: FAILED (${e.message})`);
      if (prev?.cats?.[t]) cats[t] = prev.cats[t]; // keep last good values
    }
  }
  const divLine = (cats.Currency || []).find(i => i.id === "divine");
  if (!divLine || failed.includes("Currency")) throw new Error("Currency did not load; nothing written.");

  // ---- icons: download once, reference by file name ----
  await downloadIcons(cats, [...EXCHANGE, ...STASH, ...BOSS_ONLY, ...EXTRA]);

  // ---- Bosses tab items that live outside the farm categories (uniques, gems, viscera): one row
  // per name, kept in latest.json under "boss" and in the hourly history (small: ~100 rows). ----
  // (divination cards share names with some uniques, e.g. Choking Guilt, so they never count here)
  const farmNames = new Set([...EXCHANGE, ...STASH].filter(c => c !== "DivinationCard").flatMap(c => (cats[c] || []).map(x => x.n)));
  const boss = {};
  for (const n of bossItemNames()) {
    if (farmNames.has(n)) continue;
    for (const c of [...BOSS_ONLY, ...EXTRA]) {
      const hits = (cats[c] || []).filter(x => x.n === n);
      if (!hits.length) continue;
      const x = bossVariant(hits);
      (boss[c] ||= []).push({ id: x.id, n: x.n, p: x.p, v: x.v, ...(x.base ? { base: x.base } : {}), ...(x.s ? { s: x.s } : {}), ...(x.i ? { i: x.i } : {}) });
      break;
    }
  }

  // Investments tab: watched uniques/gems outside the farm categories, at the exact variant it watches
  // (js/investdata.js `live`), so the tab needs no extra.json and they get hourly history.
  for (const w of WATCH) {
    const [c, id] = w.live.split("|");
    if (!EXTRA.includes(c) || boss[c]?.some(x => x.id === id)) continue;
    const x = (cats[c] || []).find(r => r.id === id);
    if (x) (boss[c] ||= []).push({ id: x.id, n: x.n, p: x.p, v: x.v, ...(x.s ? { s: x.s } : {}), ...(x.i ? { i: x.i } : {}) });
  }

  await unidPrices(boss, league, cats, same(prevLatest) ? prevLatest.boss || {} : {});

  // ---- latest.json (farm categories, committed) + extra.json (later features, deployed only) ----
  const t = started.toISOString();
  const pick = list => Object.fromEntries(Object.entries(cats).filter(([c]) => list.includes(c)));
  await writeJson(path.join(ROOT, "data/latest.json"), { t, game: "poe1", unit: "c", league, slug, div: divLine.p, failed, cats: pick([...EXCHANGE, ...STASH]), boss });
  await writeJson(path.join(ROOT, "data/extra.json"), { t, game: "poe1", unit: "c", league, slug, div: divLine.p, failed, cats: pick(EXTRA) });

  // ---- hourly snapshot: id -> [chaos, volume or listings], farm categories only (the site loads
  // these per time window, so they stay small). Extra categories once a day, at 00 UTC, in extra.json. ----
  const day = t.slice(0, 10), hour = t.slice(11, 13);
  const histSnap = list => {
    const snap = { t, game: "poe1", unit: "c", league, div: divLine.p, p: {} };
    for (const c of list) for (const x of cats[c] || []) {
      if (failed.includes(c)) continue; // do not record stale copies as history
      snap.p[`${c}|${x.id}`] = [x.p, x.v];
    }
    return snap;
  };
  const histDir = path.join(ROOT, "data/history", slug);
  const hourly = histSnap([...EXCHANGE, ...STASH]);
  for (const c in boss) if (!failed.includes(c)) for (const x of boss[c]) if (!x.old) hourly.p[`${c}|${x.id}`] = [x.p, x.v];
  await writeJson(path.join(histDir, day, `${hour}.json`), hourly);
  if (hour === "00") await writeJson(path.join(histDir, day, "extra.json"), histSnap(EXTRA));
  const indexPath = path.join(histDir, "index.json");
  const index = await readJson(indexPath, { league, slug, snapshots: [] });
  const key = `${day}/${hour}`;
  index.snapshots = [...new Set([...index.snapshots, key])].sort();
  await writeJson(indexPath, index);
  const leagues = await readJson(path.join(ROOT, "data/history/leagues.json"), []);
  if (!leagues.some(l => l.slug === slug)) { leagues.push({ league, slug, first: t }); await writeJson(path.join(ROOT, "data/history/leagues.json"), leagues); }

  console.log(`Wrote latest.json and history ${slug}/${key}. Failed: ${failed.join(", ") || "none"}`);
}

/* ======================= Path of Exile 2 ======================= *
 * Same politeness and file shapes as PoE1, under data/poe2/. Base unit: exalted. poe.ninja's PoE2 exchange
 * prices are in divines (primaryValue) and core.rates.exalted is exalted per divine, so p = primaryValue ×
 * rate and `div` = rate (exalted per divine, the same role chaos per divine plays for PoE1). Runs after PoE1
 * has written its files, inside its own time budget; any failure here leaves PoE1 untouched.
 * Uniques (BOSS2): only the rows the Bosses and Investments tabs name are kept, in latest.json "boss" and the
 * hourly snapshots, as for PoE1. No extra.json or trade-site lookups for PoE2. */
const P2 = GAMES.poe2;
const POE2_BUDGET_MS = Number(process.env.POE2_BUDGET_MS ?? 4 * 60e3);

/** What poe.ninja's PoE2 rates mean. core.primary is the currency its prices are in (divine whenever we looked,
 *  but PoE1's is chaos and a fresh league could start on exalted); core.rates = how much of each other currency
 *  one primary buys. Throws when the exalted or divine rate is missing. */
export function poe2Rates(core) {
  const p = core?.primary, r = { ...core?.rates, [p]: 1 };
  const scale = r.exalted, rate = r.exalted / r.divine;   // exalted per primary, exalted per divine
  if (!(scale > 0) || !(rate > 0) || !isFinite(rate)) throw new Error(`unexpected core: primary ${p}, rates ${JSON.stringify(core?.rates)}`);
  return { rate, scale, chaosPerDiv: r.chaos / r.divine };
}

/** An empty category answers with an empty core (no rates): fall back to the Currency rates then. */
const hasRates = core => !!core?.primary && Object.keys(core.rates || {}).length > 0;

/** A stash line's price in exalted. Seen on an old league (Dec 2026): primaryValue, in the primary currency;
 *  the others are a fallback. */
let stashField = null;
function stashExalted(l, rate, chaosPerDiv, scale) {
  const [f, v] = l.exaltedValue > 0 ? ["exaltedValue", l.exaltedValue] : l.divineValue > 0 ? ["divineValue", l.divineValue * rate]
    : l.primaryValue > 0 ? ["primaryValue", l.primaryValue * scale] : l.chaosValue > 0 ? ["chaosValue", l.chaosValue * rate / chaosPerDiv] : [null, 0];
  if (f && !stashField) { stashField = f; console.log(`  PoE2 stash prices read from ${f}`); }
  return v;
}

async function poe2() {
  const started = new Date(), deadline = Date.now() + POE2_BUDGET_MS;
  const dir = path.resolve(ROOT, process.env.POE2_OUT || P2.root);   // POE2_OUT: test data goes elsewhere (scripts/poe2-testdata.mjs)
  const latestPath = path.join(dir, "latest.json");
  const prevLatest = await readJson(latestPath, null);
  const idx = await getJson(`${P2.api}/data/index-state`, 3);
  const over = process.env.POE2_LEAGUE;   // local testing only, e.g. POE2_LEAGUE=Standard
  const lg = over ? [...(idx.economyLeagues || []), ...(idx.oldEconomyLeagues || [])].find(l => l.name === over) : pickLeague("poe2", idx);
  if (!lg) {
    console.log("PoE2: no trade league on poe.ninja (between leagues): nothing fetched.");
    // mark the last league as over once, so the site can say so; no file changes on later runs
    if (prevLatest && !prevLatest.ended) { prevLatest.ended = true; await writeJson(latestPath, prevLatest); }
    return;
  }
  const league = lg.name, slug = lg.url || league.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  console.log(`PoE2 league: ${league} (${slug})`);
  const prev = prevLatest?.league === league ? prevLatest.cats || {} : {};

  const cats = {}, failed = [];
  let rate = null, chaosPerDiv = null, scale = null;   // exalted per divine, chaos per divine, exalted per unit poe.ninja prices in
  const L = encodeURIComponent(league);
  for (const [kind, t] of [...P2.EX.map(t => ["exchange", t]), ...P2.ST.map(t => ["stash", t])]) {
    try {
      if (Date.now() > deadline) throw new Error("PoE2 time budget used up");
      const url = kind === "exchange" ? `${P2.api}/economy/exchange/current/overview?league=${L}&type=${t}` : `${P2.api}/economy/stash/current/item/overview?league=${L}&type=${t}`;
      const j = await getJson(url, 3);
      if (t === "Currency") {
        ({ rate, scale, chaosPerDiv } = poe2Rates(j.core));
      }
      let list;
      if (kind === "exchange") list = parseExchange(j, scale);
      else {
        // stash pages carry their own core (primary exalted on 1.0, divine on the Currency exchange): use it
        const r = hasRates(j.core) ? poe2Rates(j.core) : { rate, scale, chaosPerDiv };
        list = parseStash({ lines: (j.lines || []).map(l => ({ ...l, chaosValue: stashExalted(l, r.rate, r.chaosPerDiv, r.scale) })) }, true);
      }
      if (list.length) cats[t] = list;
      console.log(`  ${t}: ${list.length}`);
    } catch (e) {
      failed.push(t);
      console.warn(`  ${t}: FAILED (${e.message})`);
      if (t === "Currency") throw new Error("PoE2 Currency did not load; nothing written for PoE2.");
      if (prev[t]) cats[t] = prev[t];
    }
  }
  // Bosses and Investments tabs: the uniques they name, one row per name (uncorrupted, then most listed).
  // Last, so a slow run drops these before anything else; a failed category keeps its previous rows.
  const boss = {}, prevBoss = prevLatest?.league === league ? prevLatest.boss || {} : {}, bossFailed = [];
  const named = bossItemNames(BOSSES_DATA2);
  for (const w of WATCH2) if (BOSS2.includes(w.live.split("|")[0])) named.add(w.n);
  for (const t of BOSS2) {
    try {
      if (Date.now() > deadline) throw new Error("PoE2 time budget used up");
      const j = await getJson(`${P2.api}/economy/stash/current/item/overview?league=${L}&type=${t}`, 2);
      const r = hasRates(j.core) ? poe2Rates(j.core) : { rate, scale, chaosPerDiv }, best = new Map();
      for (const l of j.lines || []) {
        const p = stashExalted(l, r.rate, r.chaosPerDiv, r.scale), v = l.listingCount || 0;
        if (!named.has(l.name) || !(p > 0)) continue;
        const x = { id: l.detailsId || String(l.id), n: l.name, p: r4(p), v, s: ((l.sparkLine || l.sparkline)?.data || []).map(r1), icon: iconUrl(l.icon), cor: !!l.corrupted };
        const old = best.get(l.name);
        if (!old || (old.cor !== x.cor ? old.cor : x.v > old.v)) best.set(l.name, x);
      }
      if (best.size) boss[t] = [...best.values()].map(({ cor, ...x }) => x);
      console.log(`  ${t}: ${best.size} of ${j.lines?.length ?? 0}`);
    } catch (e) { bossFailed.push(t); console.warn(`  ${t}: FAILED (${e.message})`); if (prevBoss[t]) boss[t] = prevBoss[t]; }
  }
  // the divine itself is exactly `rate`
  const div = r4(rate);
  let divLine = (cats.Currency || []).find(i => i.id === "divine");
  if (!divLine) (cats.Currency ||= []).push(divLine = { id: "divine", n: "Divine Orb", v: 0 });   // the currency prices are in may have no line of its own
  divLine.p = div;

  await downloadIcons({ ...cats, ...boss }, [...P2.CORE, ...BOSS2], deadline);

  const t = started.toISOString(), day = t.slice(0, 10), hour = t.slice(11, 13);
  await writeJson(latestPath, { t, game: "poe2", unit: "ex", league, slug, div, failed, cats, boss });
  const snap = { t, game: "poe2", unit: "ex", league, div, p: {} };
  for (const c in cats) if (!failed.includes(c)) for (const x of cats[c]) snap.p[`${c}|${x.id}`] = [x.p, x.v];
  for (const c in boss) if (!bossFailed.includes(c)) for (const x of boss[c]) snap.p[`${c}|${x.id}`] = [x.p, x.v];
  const histDir = path.join(dir, "history", slug);
  await writeJson(path.join(histDir, day, `${hour}.json`), snap);
  const indexPath = path.join(histDir, "index.json");
  const index = await readJson(indexPath, { league, slug, snapshots: [] });
  index.snapshots = [...new Set([...index.snapshots, `${day}/${hour}`])].sort();
  await writeJson(indexPath, index);
  const leaguesPath = path.join(dir, "history/leagues.json"), leagues = await readJson(leaguesPath, []);
  if (!leagues.some(l => l.slug === slug)) { leagues.push({ league, slug, first: t }); await writeJson(leaguesPath, leagues); }
  console.log(`Wrote poe2/latest.json and history ${slug}/${day}/${hour}. Failed: ${failed.join(", ") || "none"}`);
}

/* ---- run: PoE1 first (its files are written before PoE2 starts), then PoE2. GAMES=poe1 or poe2 runs one. ---- */
const run = (process.env.GAMES || "poe1,poe2").split(",").map(s => s.trim());
let code = 0;
if (run.includes("poe1")) await poe1().catch(e => { console.error(e); code = 1; });
if (run.includes("poe2")) await poe2().catch(e => console.error("PoE2 skipped this run:", e.message));   // never fails the run
process.exitCode = code;
