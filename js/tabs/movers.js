// "What's moving": the 50 regularly traded items whose price moved most over the window, up or down.
import { state } from "../state.js";
import { allItems, changes, liquid, isStash, TH } from "../metrics.js";
import { itemRows } from "../ui.js";
import { wireRows } from "../detail.js";

export default {
  id: "movers",
  label: "Movers",
  render() {
    const L = state.tl.labels;
    const top = allItems()
      .filter(x => x.s && liquid(x.it, x.c) && x.it.p >= TH().moverP && (isStash(x.c) || x.it.v >= TH().moverV))
      .map(x => ({ ...x, ch: changes(x.s) }))
      .filter(x => x.ch.long != null)
      .sort((a, b) => Math.abs(b.ch.long) - Math.abs(a.ch.long))
      .slice(0, 50);
    return `<div class="fmain prices"><div class="eyebrow">Biggest moves <span class="mute">last ${L.long}, up or down</span></div>${top.length ? itemRows(top, "movers") : '<p class="mute">No price history for this window yet.</p>'}</div>`;
  },
  mount(root) { wireRows(root); },
};
