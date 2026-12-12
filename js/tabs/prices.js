// Prices: every item, biggest rise first.
import { state, G } from "../state.js";
import { allItems, changes, liquid, isStash, sinceChange, TH } from "../metrics.js";
import { esc, itemRows, $ } from "../ui.js";
import { sortState } from "../sort.js";
import { wireRows } from "../detail.js";

let query = "", cat = "", shown = 0, watch = null;
const STEP = 100;   // rows added each time the end of the list scrolls into view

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

/** Rise over the whole window. */
const rise = x => x.s ? x.s.at(-1) / x.s[0] : 0;
/** Traded enough and worth enough to list first; the rest follows. Exchange items also need 3+ of them
 *  traded a day: 419c traded of a 1,260c card is not a market. */
const real = x => liquid(x.it, x.c) && x.it.p >= TH().moverP && (isStash(x.c) || x.it.v >= 3 * x.it.p);

function list() {
  const q = query.toLowerCase();
  const rows = allItems().filter(x => (!cat || x.c === cat) && x.it.n.toLowerCase().includes(q))
    .sort((a, b) => real(b) - real(a) || rise(b) - rise(a));
  const s = sortState("items");
  if (s) {
    const v = rows.map((x, i) => ({ x, i, v: colValue(x, s.col) }));
    v.sort((a, b) => a.v == null || b.v == null ? (a.v == null) - (b.v == null) || a.i - b.i
      : (typeof a.v === "string" ? a.v.localeCompare(b.v) : a.v - b.v) * s.dir || a.i - b.i);
    rows.splice(0, rows.length, ...v.map(y => y.x));
  }
  return (rows.length ? itemRows(rows.slice(0, shown), "items") : '<p class="mute">Nothing found.</p>')
    + (rows.length > shown ? '<div id="more"></div>' : "");
}

export default {
  id: "prices",
  label: "Prices",
  render() {
    shown = Math.max(shown, STEP);
    return `<div class="fmain prices"><div class="filters"><input id="q" type="search" placeholder="Search items" aria-label="Search items" value="${esc(query)}"><select id="cat" aria-label="Category"><option value="">All categories</option>${Object.keys(state.snap.cats).map(c => `<option value="${esc(c)}" ${c === cat ? "selected" : ""}>${esc(G().LABEL[c] || c)}</option>`).join("")}</select></div><div id="list">${list()}</div></div>`;
  },
  mount(root) {
    const el = $("list");
    const end = () => { watch?.disconnect(); const m = $("more"); if (m) (watch = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { shown += STEP; draw(); } }, { rootMargin: "600px" })).observe(m); };
    const draw = () => { el.innerHTML = list(); wireRows(el); end(); };
    const reset = () => { shown = STEP; draw(); };
    $("q").oninput = e => { query = e.target.value; reset(); };
    $("cat").onchange = e => { cat = e.target.value; reset(); };
    // re-cut the list after a header click so the top rows are the top of the whole list
    el.addEventListener("tablesort", e => { if (e.detail.id === "items") reset(); });
    wireRows(root);
    end();
  },
};
