// Downloads past PoE2 leagues' daily prices from poe.ninja (it publishes no PoE2 dumps) into .cache/poe2-hist/
// (git-ignored), one polite request at a time, skipping what is already there. Run by hand, then
// scripts/poe2-invest.mjs turns it into data/poe2/invest/history.json.  node scripts/poe2-history.mjs
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EX2 } from "../js/games.js";
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.cache/poe2-hist");
const A = "https://poe.ninja/poe2/api/economy", UA = "Mozilla/5.0 (compatible; lootscout-bot/1.0)";
const LEAGUES = ["Rise of the Abyssal", "Fate of the Vaal", "Runes of Aldur", "Forbidden Rites"];
const UNIQUES = ["UniqueWeapons", "UniqueArmours", "UniqueAccessories", "UniqueJewels"];
const MIN_DIV = 0.05, GAP = 1600;   // only items worth at least this many divines at the league's end
const sleep = ms => new Promise(r => setTimeout(r, ms)), has = p => access(p).then(() => true, () => false);
async function get(url) {
  for (let i = 0; i < 4; i++) {
    await sleep(GAP);
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } }).catch(() => null);
    if (r?.ok) return r.json();
    if (r && (r.status === 404 || r.status === 400)) return null;
    if (r?.status === 403) throw new Error("poe.ninja refused (403): stopping");
    await sleep((Number(r?.headers.get("retry-after")) || 5 * 3 ** i) * 1000);
  }
  return null;
}
const safe = s => s.replace(/[^a-z0-9-]/gi, "_");
for (const L of LEAGUES) {
  const dir = path.join(OUT, safe(L)), l = encodeURIComponent(L); await mkdir(dir, { recursive: true });
  let n = 0;
  const save = async (f, u) => { const p = path.join(dir, f + ".json"); if (await has(p)) return; const j = await get(u); if (j) { await writeFile(p, JSON.stringify(j)); n++; } };
  for (const t of EX2) {
    const o = await get(`${A}/exchange/current/overview?league=${l}&type=${t}`); if (!o) continue;
    await writeFile(path.join(dir, `_${t}.json`), JSON.stringify({ rates: o.core?.rates, lines: o.lines, items: o.items }));
    const by = new Map((o.items || []).map(i => [i.id, i]));
    for (const x of o.lines || []) if (x.primaryValue >= MIN_DIV || x.id === "divine") await save(`${t}~${safe(x.id)}`, `${A}/exchange/current/details?league=${l}&type=${t}&id=${encodeURIComponent(by.get(x.id)?.detailsId || x.id)}`);
  }
  for (const t of UNIQUES) {
    const o = await get(`${A}/stash/current/item/overview?league=${l}&type=${t}`); if (!o?.lines?.length) continue;
    await writeFile(path.join(dir, `_${t}.json`), JSON.stringify({ rates: o.core?.rates, lines: o.lines.map(({ id, name, baseType, detailsId, primaryValue, listingCount, corrupted, icon }) => ({ id, name, baseType, detailsId, primaryValue, listingCount, corrupted, icon })) }));
    for (const x of o.lines) if (x.primaryValue >= 1 && x.listingCount >= 20) await save(`${t}~${safe(x.detailsId)}`, `${A}/stash/current/item/history?league=${l}&type=${t}&id=${x.id}`);
  }
  console.log(L, n, "new");
}
