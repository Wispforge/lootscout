import { state } from "../state.js";
import { allItems, changes, liquid, isStash, supply } from "../metrics.js";
import { itemRows } from "../ui.js";
import { wireRows } from "../detail.js";

const P = v => Math.round(v * 100) + "%";

export default {
  id: "movers",
  label: "Movers",
  render() {
    const tl = state.tl, L = tl.labels, k = state.sort === "score" ? "short" : state.sort;
    const all = allItems().filter(x => x.s && liquid(x.it, x.c) && x.it.p >= 2 && (isStash(x.c) || x.it.v >= 1000));
    all.forEach(x => x.ch = changes(x.s));
    const sorted = [...all].sort((a, b) => b.ch[k] - a.ch[k]);
    const up = .08 * tl.k, cap = .25 * tl.k;   // thresholds scale with the window, like the signals
    const early = all.filter(x => x.ch.short > up && x.ch.long < cap && x.it.p >= 5).sort((a, b) => b.ch.short - a.ch.short).slice(0, 15);
    const stash = all.filter(x => isStash(x.c)).map(x => ({ ...x, sp: supply(x.c, x.it) }));
    const hasCounts = stash.some(x => x.sp?.ch != null);
    const tight = stash.filter(x => x.sp?.tight).sort((a, b) => a.sp.ch - b.sp.ch).slice(0, 15);
    return `<div class="fmain prices"><div class="eyebrow">Just started rising<span class="kbd">click an item for its chart · <kbd>↑</kbd> <kbd>↓</kbd> next item</span></div><p class="lead">Up more than ${P(up)} in the last ${L.short} but less than ${P(cap)} over ${L.long}: early in a move. Rarely traded items are left out.</p>${early.length ? itemRows(early) : '<p class="mute">Nothing fits that right now.</p>'}
  <div class="eyebrow">Getting scarce</div><p class="lead">15% or more fewer for sale over the window while the price rose less than 10%. Fewer listings often come before a price rise. Beasts, maps, invitations, wombgifts and corpses only: the currency exchange has no listing counts.</p>
  ${!hasCounts ? `<p class="note small">Needs hourly history: listing counts only exist in this site's own pulls (poe.ninja's sparkline has prices only). Results appear once pulls cover part of the window.</p>` : tight.length ? itemRows(tight) : '<p class="mute">Nothing fits that right now.</p>'}
  <div class="eyebrow">Biggest risers <span class="mute">last ${L[k]}</span></div>${itemRows(sorted.slice(0, 20))}
  <div class="eyebrow">Biggest fallers <span class="mute">last ${L[k]}</span></div>${itemRows(sorted.slice(-20).reverse())}</div>`;
  },
  mount(root) { wireRows(root); },   // an item opens the detail drawer on click, like a farm
};
