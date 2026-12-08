// Builds the Investments tab's history from poe.ninja's past-league dumps (https://poe.ninja/poe1/data,
// licensed CC BY-SA). Run by hand after adding a league to INVEST_LEAGUES (js/investdata.js):
//   node scripts/dumps.mjs            download missing zips, reduce new leagues, write data/invest/*
//   node scripts/dumps.mjs --rebuild  reduce every league again (after changing the reducer)
// Node 20+, no dependencies. Zips are fetched once, one at a time, into .cache/dumps/ (git-ignored); each
// league is reduced to .cache/invest/<League>.json (every item worth >= 0.05 div on some day), which the
// candidate scan (scripts/invest-scan.mjs) also reads. Only the watched items (WATCH) reach data/invest/.
import { createReadStream } from "node:fs";
import { open, readFile, writeFile, mkdir, access } from "node:fs/promises";
import { createInterface } from "node:readline";
import { createInflateRaw } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INVEST_LEAGUES, WATCH } from "../js/investdata.js";
import { cleanItem, mergeKeys } from "./investlib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://poe.ninja/poe1/api/data/dumps";
const UA = "Mozilla/5.0 (compatible; lootscout-bot/1.0)";   // generic: no personal information
const ZIPS = path.join(ROOT, ".cache", "dumps");
const RED = path.join(ROOT, ".cache", "invest");
const OUT = path.join(ROOT, "data", "invest");
const DAY = 864e5;
const KEEP_MIN_DIV = 0.05;   // reduced cache keeps an item if it was worth this much on some day
const KEEP_MIN_DAYS = 10;    // ... and was priced on at least this many days

const sleep = ms => new Promise(r => setTimeout(r, ms));
const exists = p => access(p).then(() => true, () => false);
const r4 = v => (v == null || !isFinite(v)) ? null : Number(Number(v).toPrecision(4));
const RANK = { High: 3, Medium: 2, Low: 1 };

async function getJson(url) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (res.ok) return res.json();
    await sleep((Number(res.headers.get("retry-after")) || 3 * 3 ** i) * 1000);
  }
  throw new Error("dump list failed: " + url);
}

/** Downloads a league's zip once. Returns its path. */
async function zipFor(name) {
  const file = path.join(ZIPS, name + ".zip");
  if (await exists(file)) return file;
  await mkdir(ZIPS, { recursive: true });
  for (let i = 0; i < 4; i++) {
    console.log(`  downloading ${name}.zip`);
    const res = await fetch(`${API}/dump?name=${encodeURIComponent(name)}`, { headers: { "User-Agent": UA } });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      await writeFile(file, buf);
      console.log(`  ${(buf.length / 1e6).toFixed(1)} MB`);
      await sleep(2000);   // polite gap before the next download
      return file;
    }
    if (res.status === 400 || res.status === 404) break;   // no point retrying
    const ra = Number(res.headers.get("retry-after"));
    await sleep(ra > 0 ? ra * 1000 : 5000 * 3 ** i);
  }
  throw new Error(`download failed: ${name}.zip`);
}

/** Minimal zip reader: the central directory gives each entry's name, method and offsets. */
async function zipEntries(file) {
  const fh = await open(file);
  try {
    const { size } = await fh.stat();
    const tailLen = Math.min(size, 65557), tail = Buffer.alloc(tailLen);
    await fh.read(tail, 0, tailLen, size - tailLen);
    const e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (e < 0) throw new Error("not a zip: " + file);
    const count = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
    const cd = Buffer.alloc(cdSize);
    await fh.read(cd, 0, cdSize, cdOff);
    const out = [];
    for (let p = 0, i = 0; i < count; i++) {
      const method = cd.readUInt16LE(p + 10), comp = cd.readUInt32LE(p + 20);
      const n = cd.readUInt16LE(p + 28), x = cd.readUInt16LE(p + 30), c = cd.readUInt16LE(p + 32);
      const local = cd.readUInt32LE(p + 42), name = cd.toString("utf8", p + 46, p + 46 + n);
      if (comp === 0xffffffff || local === 0xffffffff) throw new Error("zip64 not supported: " + name);
      const lh = Buffer.alloc(30);
      await fh.read(lh, 0, 30, local);
      out.push({ name, method, comp, data: local + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28) });
      p += 46 + n + x + c;
    }
    return out;
  } finally { await fh.close(); }
}

function lines(file, entry) {
  const raw = createReadStream(file, { start: entry.data, end: entry.data + entry.comp - 1 });
  return createInterface({ input: entry.method === 8 ? raw.pipe(createInflateRaw()) : raw, crlfDelay: Infinity });
}

/** The softcore league's CSV of a kind ("currency" / "items"): "<League>.<kind>.csv". */
function pick(entries, league, kind) {
  const e = entries.find(x => x.name === `${league}.${kind}.csv`);
  if (!e) throw new Error(`${league}.${kind}.csv not in zip: ${entries.map(x => x.name).filter(n => !/\(PL\d+\)/.test(n)).join(", ")}`);
  return e;
}

/** Item key: "<Type>|<Name>[|<Variant>[|<Links>]]", trailing empty parts dropped. */
const itemKey = (type, name, variant, links) => [type, name, variant, links].join("|").replace(/\|+$/, "");

/** Reads one league's two softcore CSVs into {key: {p: Float64Array(days), q: rank array}}. */
async function reduceLeague(meta) {
  const file = await zipFor(meta.name), entries = await zipEntries(file);
  const start = Date.parse(meta.minDate.slice(0, 10) + "T00:00:00Z");
  const days = Math.round((Date.parse(meta.maxDate.slice(0, 10) + "T00:00:00Z") - start) / DAY) + 1;
  const rows = new Map();
  const put = (key, date, value, conf) => {
    const d = Math.round((Date.parse(date + "T00:00:00Z") - start) / DAY), v = Number(value);
    if (!(d >= 0 && d < days) || !(v > 0)) return;
    let r = rows.get(key);
    if (!r) rows.set(key, r = { p: new Float64Array(days).fill(NaN), q: new Uint8Array(days) });
    const rank = RANK[conf] || 1;
    if (rank > r.q[d]) { r.p[d] = v; r.q[d] = rank; }   // same key twice a day: the better-rated one
  };
  let n = 0;
  for await (const line of lines(file, pick(entries, meta.name, "currency"))) {
    const f = line.split(";");
    if (f[3] !== "Chaos Orb" || f[0] !== meta.name) continue;
    put("Currency|" + f[2], f[1], f[4], f[5]); n++;
  }
  for await (const line of lines(file, pick(entries, meta.name, "items"))) {
    const f = line.split(";");
    if (f[0] !== meta.name) continue;
    put(itemKey(f[3], f[4], f[6], f[7]), f[1], f[8], f[9]); n++;
  }
  // Chaos per divine each day; a missing day takes the nearest priced day within 3.
  const dv = rows.get("Currency|Divine Orb");
  if (!dv) throw new Error(meta.name + ": no Divine Orb price");
  const div = Array.from(dv.p, (v, d) => {
    if (isFinite(v)) return v;
    for (let k = 1; k <= 3; k++) for (const j of [d - k, d + k]) if (isFinite(dv.p[j])) return dv.p[j];
    return NaN;
  });
  const items = {};
  for (const [key, r] of rows) {
    let priced = 0, max = 0;
    for (let d = 0; d < days; d++) if (isFinite(r.p[d])) { priced++; if (isFinite(div[d])) max = Math.max(max, r.p[d] / div[d]); }
    if (priced < KEEP_MIN_DAYS || max < KEEP_MIN_DIV) continue;
    items[key] = { p: Array.from(r.p, r4), q: Array.from(r.q, x => "-LMH"[x]).join("") };
  }
  console.log(`  ${meta.name}: ${n} rows, ${rows.size} items, ${Object.keys(items).length} kept, ${days} days`);
  return { name: meta.name, start: meta.minDate.slice(0, 10), end: meta.maxDate.slice(0, 10), days, div: div.map(r4), items };
}

async function main() {
  const rebuild = process.argv.includes("--rebuild");
  await mkdir(RED, { recursive: true });
  await mkdir(OUT, { recursive: true });
  const list = await getJson(API);
  const leagues = [];
  for (const L of INVEST_LEAGUES) {
    const meta = list.find(x => x.leagueName === L.name);
    if (!meta) { console.warn(`! ${L.name}: no dump listed, skipped`); continue; }
    const cache = path.join(RED, L.name + ".json");
    let red;
    if (!rebuild && await exists(cache)) red = JSON.parse(await readFile(cache, "utf8"));
    else {
      console.log(`${L.name}:`);
      red = await reduceLeague({ name: L.name, minDate: meta.minDate, maxDate: meta.maxDate });
      await writeFile(cache, JSON.stringify(red));
    }
    leagues.push({ ...L, red });
  }

  // data/invest/leagues.json: what the tab needs to place a league on its own calendar.
  await writeFile(path.join(OUT, "leagues.json"), JSON.stringify(leagues.map(({ red, ...L }) =>
    ({ ...L, start: red.start, end: red.end, days: red.days })), null, 1) + "\n");

  // data/invest/history.json: daily chaos price and confidence per watched item per league.
  const items = {}, missing = [];
  for (const w of WATCH) {
    items[w.id] = {};
    for (const { name, red } of leagues) {
      const it = mergeKeys(red, w.keys);
      if (it) items[w.id][name] = cleanItem(it, red.div);
      else missing.push(`${w.id} @ ${name}`);
    }
  }
  const hist = {
    source: "poe.ninja league dumps, https://poe.ninja/poe1/data, licensed CC BY-SA",
    built: new Date().toISOString().slice(0, 10),
    note: "p: chaos price per league day (day 0 = first day of the league), null = not priced or dropped as a bad price (over 4x off the surrounding week, in divines). q: confidence per day, H/M/L, - = none. div: chaos per Divine Orb.",
    div: Object.fromEntries(leagues.map(({ name, red }) => [name, red.div])),
    items,
  };
  const json = JSON.stringify(hist);
  await writeFile(path.join(OUT, "history.json"), json + "\n");
  console.log(`data/invest/history.json: ${(json.length / 1024).toFixed(0)} KB, ${WATCH.length} items, ${leagues.length} leagues`);
  if (missing.length) console.log("not in the dump (new item, renamed, or too cheap to keep):", missing.join(", "));
}

main().catch(e => { console.error(e); process.exit(1); });
