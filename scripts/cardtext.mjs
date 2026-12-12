// Run by hand when a league adds divination cards:  node scripts/cardtext.mjs
// Writes data/cards.json: card id → [stack size, reward lines, flavour text], for the full cards (js/divcard.js).
// Source: the npm package @navali/poe1-divination-cards (card text scraped from the PoE Wiki), read from jsDelivr.
// A reward line is a list of [colour class, text].
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cards = await (await fetch("https://cdn.jsdelivr.net/npm/@navali/poe1-divination-cards@latest/data/cards.json")).json();
const ent = s => s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const slug = n => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’,.!?]/g, "").split(/[\s-]+/).filter(Boolean).join("-");
const clean = s => (s || "").replace(/\[\[File:[^\]]*\]\]/g, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1");

/** Wiki reward HTML → lines of [class, text]. */
function reward(html) {
  const s = clean(html).replace(/<span class="hoverbox__display[^"]*">[^<]*<\/span>/g, "");
  const lines = [[]], stack = ["default"];
  for (const [, tag, text] of s.matchAll(/(<[^>]*>)|([^<]+)/g)) {
    if (text) { const t = ent(text).replace(/\s+/g, " "); if (t.trim()) lines.at(-1).push([stack.at(-1), t]); }
    else if (/^<br/i.test(tag)) lines.push([]);
    else if (/^<\//.test(tag)) { if (stack.length > 1) stack.pop(); }
    else stack.push(/\btc -(\w+)/.exec(tag)?.[1] || stack.at(-1));
  }
  return lines.filter(l => l.length);
}
const out = {};
for (const c of cards) out[slug(c.name)] = [c.stack_size, reward(c.reward_html), ent(clean(c.flavour_html).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "")).replace(/ *\n */g, "\n").trim()];
await writeFile(path.join(ROOT, "data/cards.json"), JSON.stringify(Object.fromEntries(Object.entries(out).sort())));
const art = Object.keys(JSON.parse(await readFile(path.join(ROOT, "scripts/cardart.json"), "utf8")));
const priced = JSON.parse(await readFile(path.join(ROOT, "data/latest.json"), "utf8")).cats.DivinationCard;
console.log(`${Object.keys(out).length} cards. Priced but no text: ${priced.filter(x => !out[x.id]).map(x => x.n).join(", ") || "none"}. Art but no text: ${art.filter(x => !out[x]).join(", ") || "none"}`);
