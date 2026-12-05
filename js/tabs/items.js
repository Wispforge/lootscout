import { LABEL } from "../config.js";
import { state } from "../state.js";
import { allItems, changes, liquid, sinceChange } from "../metrics.js";
import { esc, itemRows, $ } from "../ui.js";
import { sortState } from "../sort.js";
import { wireRows } from "../detail.js";

let query = "", cat = "";
const SHOW = 150;

/** Sort value per itemRows column (Item, Price, Traded/listed, short, mid, long, Since pull), so a
 *  clicked column orders the whole filtered list, not just the rows shown. */
function colValue(x, col) {
  if (col === 0) return x.it.n.toLowerCase();
  if (col === 1) return x.it.p;
  if (col === 2) return x.it.v;
  const ch = x.s ? changes(x.s) : null;
  if (col >= 3 && col <= 5) return ch ? ch[["short", "mid", "long"][col - 3]] : null;
  if (col === 6 && state.compare) return sinceChange(x.c, x.it);
  return null;
}

function list() {
  const q = query.toLowerCase();
  const k = state.sort === "score" ? "short" : state.sort;
  const rows = allItems().filter(x => (!cat || x.c === cat) && x.it.n.toLowerCase().includes(q))
    .sort((a, b) => liquid(b.it, b.c) - liquid(a.it, a.c) || (b.s ? changes(b.s)[k] : -9) - (a.s ? changes(a.s)[k] : -9));
  const s = sortState("items");
  if (s) {
    const v = rows.map((x, i) => ({ x, i, v: colValue(x, s.col) }));
    v.sort((a, b) => a.v == null || b.v == null ? (a.v == null) - (b.v == null) || a.i - b.i
      : (typeof a.v === "string" ? a.v.localeCompare(b.v) : a.v - b.v) * s.dir || a.i - b.i);
    rows.splice(0, rows.length, ...v.map(y => y.x));
  }
  return `<p class="small mute" style="margin-bottom:8px">${rows.length} items${rows.length > SHOW ? `, showing the first ${SHOW}` : ""}. Click a column to sort all of them by it.</p>${itemRows(rows.slice(0, SHOW), "items")}`;
}

export default {
  id: "items",
  label: "All items",
  render() {
    return `<div class="fmain prices"><div class="eyebrow">All items<span class="kbd">click an item for its chart · <kbd>↑</kbd> <kbd>↓</kbd> next item</span></div><div class="filters"><input id="q" type="search" placeholder="Search items" aria-label="Search items" value="${esc(query)}"><select id="cat" aria-label="Category"><option value="">All categories</option>${Object.keys(state.snap.cats).map(c => `<option value="${esc(c)}" ${c === cat ? "selected" : ""}>${esc(LABEL[c] || c)}</option>`).join("")}</select></div><div id="list">${list()}</div></div>`;
  },
  mount(root) {
    const redraw = () => { $("list").innerHTML = list(); wireRows($("list")); };
    $("q").oninput = e => { query = e.target.value; redraw(); };
    $("cat").onchange = e => { cat = e.target.value; redraw(); };
    // re-cut the list after a header click so the top rows are the top of the whole list
    $("list").addEventListener("tablesort", e => { if (e.detail.id === "items") redraw(); });
    wireRows(root);
  },
};
