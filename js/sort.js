// Click-to-sort for every table (th) and expandable list (.lhead spans) inside #view and the detail
// panel. Values come from a cell's data-t (text) or data-v (number) if set, else its first visible line: prices
// ("2.3 div", "156c"), percentages and counts are read as numbers, anything else as text; "–" and
// empty cells always sort last. First click sorts numbers high→low (text A→Z), the next reverses.
// A sort is remembered per table (data-sort-id, else its header text + position) and re-applied when
// the tab re-renders. A tab's own sort control should call clearSorts().
import { state } from "./state.js";

const saved = new Map();   // key -> {col, dir: 1 | -1}
let busy = false;

/** Sort chosen for a table with data-sort-id="<id>", so a tab can order its full list before
 *  cutting it to the rows it shows. */
export const sortState = id => saved.get("id:" + id) || null;
export function clearSorts() { saved.clear(); }

function parts(box) {
  if (box.tagName === "TABLE") {
    const head = [...box.tHead?.rows[0]?.cells || []];
    const groups = [];
    for (const tr of box.tBodies[0]?.rows || []) {
      if (tr.classList.contains("fxrow") && groups.length) groups[groups.length - 1].push(tr);
      else groups.push([tr]);
    }
    return { head, groups, cells: g => [...g[0].cells], parent: box.tBodies[0] };
  }
  const head = [...box.querySelector(":scope > .lhead")?.children || []];
  // rows: expandable <details> (cells in its summary) or plain .lr rows (cells are its children)
  const groups = [...box.querySelectorAll(":scope > details, :scope > .lr")].map(d => [d]);
  return { head, groups, cells: g => [...(g[0].tagName === "DETAILS" ? g[0].querySelector("summary") : g[0])?.children || []], parent: box };
}

function keyOf(box, head) {
  if (box.dataset.sortId) return "id:" + box.dataset.sortId;
  const sig = head.map(c => c.textContent.trim()).join("|");
  const same = [...document.querySelectorAll("#view table, #view .list, #pbody table")].filter(b => b.dataset.sortId == null && parts(b).head.map(c => c.textContent.trim()).join("|") === sig);
  return sig + "#" + same.indexOf(box);
}

export function value(el, col) {
  if (!el) return null;
  if (el.dataset.t != null) return el.dataset.t;
  if (el.dataset.v != null) return el.dataset.v === "" ? null : Number(el.dataset.v);
  const lines = (el.innerText || "").split("\n").map(s => s.trim()).filter(Boolean), line = lines[0] || "";
  if (!line || /^[–-]$/.test(line)) return null;
  if (col > 0) {
    // first line with a digit: change arrows and screen-reader words can sit on lines of their own
    const m = /([+\-−]?)\s*(\d[\d,]*(?:\.\d+)?)\s*(div|c\b|%)?/.exec((lines.find(l => /\d/.test(l)) || "").replace(/^(up|down|about flat)\s/, ""));
    if (m) { let v = Number(m[2].replace(/,/g, "")); if (m[1] && m[1] !== "+") v = -v; if (m[3] === "div") v *= state.snap?.div || 1; return v; }
  }
  const t = line.replace(/^▶\s*/, "").toLowerCase();
  return /^\d+$/.test(t) ? Number(t) : t;
}

function apply(box, col, dir) {
  const p = parts(box);
  const vals = p.groups.map((g, i) => ({ g, i, v: value(p.cells(g)[col], col) }));
  vals.sort((a, b) => {
    if (a.v == null || b.v == null) return (a.v == null) - (b.v == null) || a.i - b.i;
    const c = typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : String(a.v).localeCompare(String(b.v));
    return c * dir || a.i - b.i;
  });
  if (vals.some((x, i) => x.g !== p.groups[i])) {
    busy = true;
    const frag = document.createDocumentFragment();
    for (const x of vals) for (const el of x.g) frag.appendChild(el);
    p.parent.appendChild(frag);
    busy = false;
  }
  p.head.forEach((h, i) => h.setAttribute("aria-sort", i === col ? (dir > 0 ? "ascending" : "descending") : "none"));
}

function prepare() {
  for (const box of document.querySelectorAll("#view table, #view .list, #pbody table")) {
    const p = parts(box);
    if (!p.head.length || p.groups.length < 2) continue;
    p.head.forEach((h, i) => {
      if (h.classList.contains("sortable")) return;
      h.classList.add("sortable"); h.tabIndex = 0;
      if (!h.hasAttribute("aria-sort")) h.setAttribute("aria-sort", "none");
      h.title = h.title || "Sort by this column";
      h.dataset.col = i;
    });
    const s = saved.get(keyOf(box, p.head));
    if (s) apply(box, s.col, s.dir);
  }
}

function onHead(ev) {
  const h = ev.target.closest?.(".sortable");
  if (!h || (ev.type === "keydown" && ev.key !== "Enter" && ev.key !== " ")) return;
  ev.preventDefault();
  const box = h.closest("table") || h.closest(".list");
  const p = parts(box), col = Number(h.dataset.col), key = keyOf(box, p.head);
  const cur = saved.get(key);
  let dir;
  if (cur?.col === col) dir = -cur.dir;
  else { const first = p.groups.map(g => value(p.cells(g)[col], col)).find(v => v != null); dir = typeof first === "number" ? -1 : 1; }
  saved.set(key, { col, dir });
  apply(box, col, dir);
  box.dispatchEvent(new CustomEvent("tablesort", { bubbles: true, detail: { id: box.dataset.sortId, col, dir } }));
}

export function initSort() {
  document.addEventListener("click", onHead);
  document.addEventListener("keydown", onHead);
  const obs = new MutationObserver(() => { if (!busy) prepare(); });
  for (const id of ["view", "pbody"]) { const el = document.getElementById(id); if (el) obs.observe(el, { childList: true, subtree: true }); }
}
