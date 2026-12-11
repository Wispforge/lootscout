// Run by hand when poe.ninja lists new divination cards (poe.ninja has no card art):
//   node scripts/cards.mjs        (needs sharp: npm i --no-save sharp)
// Finds each card's picture on GGG's image CDN and writes scripts/cardart.json (card id → file name on the CDN),
// which fetch.mjs turns into icon URLs. The file name is usually the card's name in CamelCase; for the rest the
// trade site says it (`artFilename` on any listing). Pictures are saved small in icons/, so fetch.mjs finds
// them already there. A card that is not in the list keeps the blue card glyph.
import { readFile, writeFile, access, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UA = "Mozilla/5.0 (compatible; lootscout-bot/1.0)";
const CDN = "https://web.poecdn.com/image/divination-card/", TRADE = "https://www.pathofexile.com/api/trade";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const exists = p => access(p).then(() => true, () => false);
const mapPath = path.join(ROOT, "scripts/cardart.json");
const map = await readFile(mapPath, "utf8").then(JSON.parse, () => ({}));
const latest = JSON.parse(await readFile(path.join(ROOT, "data/latest.json"), "utf8"));
const cap = w => w[0].toUpperCase() + w.slice(1);

/** The picture, or null when the CDN has none under that name. */
async function art(file) {
  await sleep(200);
  const r = await fetch(`${CDN}${file}.png`, { headers: { "User-Agent": UA } });
  return r.ok && /^image\//.test(r.headers.get("content-type") || "") ? Buffer.from(await r.arrayBuffer()) : null;
}
/** Small palette PNG under the same name fetch.mjs would give this URL. */
async function save(file, buf) {
  const dest = path.join(ROOT, "icons", createHash("sha1").update(`${CDN}${file}.png`).digest("hex").slice(0, 12) + ".png");
  if (!(await exists(dest))) await writeFile(dest, await sharp(buf).png({ palette: true, colours: 128, effort: 10 }).toBuffer());
  return (await stat(dest)).size;
}
async function fromTrade(name) {
  const H = { "User-Agent": UA, "Content-Type": "application/json", Accept: "application/json" };
  await sleep(12000);   // the trade search allows 30 per 5 minutes
  const s = await fetch(`${TRADE}/search/${encodeURIComponent(latest.league)}`, { method: "POST", headers: H, body: JSON.stringify({ query: { status: { option: "any" }, type: name }, sort: { price: "asc" } }) });
  if (s.status === 429 || s.status === 403) throw new Error(`trade site said ${s.status}: try again later`);
  const j = await s.json();
  if (!j.result?.length) return null;
  await sleep(2500);
  const f = await (await fetch(`${TRADE}/fetch/${j.result[0]}?query=${j.id}`, { headers: H })).json();
  return f.result?.[0]?.item?.artFilename || null;
}

let bytes = 0;
const lost = [];
for (const { id, n } of latest.cats.DivinationCard) {
  let buf = null;
  if (!map[id]) {
    const words = n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’,.!?]/g, "").split(/[\s-]+/).filter(Boolean);
    for (const g of new Set([words.map(cap).join(""), words.join("")])) if ((buf = await art(g))) { map[id] = g; break; }
  }
  if (!map[id]) {
    try { const g = await fromTrade(n); if (g && (buf = await art(g))) map[id] = g; console.log(`  ${n}: trade site says ${g}`); }
    catch (e) { console.warn(`  ${n}: ${e.message}`); }
  }
  if (!map[id]) { lost.push(n); continue; }
  buf ||= await art(map[id]);
  if (buf) bytes += await save(map[id], buf);
}
await writeFile(mapPath, JSON.stringify(Object.fromEntries(Object.entries(map).sort()), null, 1) + "\n");
console.log(`${Object.keys(map).length} cards, ${Math.round(bytes / 1024)} KB. No picture: ${lost.join(", ") || "none"}`);
