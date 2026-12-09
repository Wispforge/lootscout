// Deploy only: icons/*.png → WebP in <cache dir>, converting only icons not already there.
//   node scripts/webp.mjs <cache dir>   (needs: npm i --no-save sharp)
import { readdir, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "icons"), OUT = path.resolve(process.argv[2] || ".cache/webp");
await mkdir(OUT, { recursive: true });
const done = new Set(await readdir(OUT));
const todo = (await readdir(SRC)).filter(f => f.endsWith(".png") && !done.has(f.replace(/\.png$/, ".webp")));

let i = 0, failed = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < todo.length) {
    const f = todo[i++];
    try { await sharp(path.join(SRC, f)).webp({ quality: 88, alphaQuality: 100, effort: 4 }).toFile(path.join(OUT, f.replace(/\.png$/, ".webp"))); }
    catch (e) { failed++; console.warn(`${f}: ${e.message}`); }
  }
}));
console.log(`webp: ${todo.length - failed} converted, ${done.size} cached, ${failed} failed`);
if (failed) process.exit(1);   // the page would show broken icons: keep the PNG deploy instead
