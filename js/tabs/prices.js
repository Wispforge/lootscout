// Prices tab: Movers ("What's moving") and All items ("Search all items") behind one switch, so the tab row
// stays short. Each view keeps its own render/mount (js/tabs/movers.js, js/tabs/items.js) and shares the dock pick (state.tab).
import movers from "./movers.js";
import items from "./items.js";

const VIEWS = { moving: ["What's moving", movers], all: ["Search all items", items] };
let view = (() => { try { return localStorage.getItem("prices.view") === "all" ? "all" : "moving"; } catch { return "moving"; } })();

export default {
  id: "prices",
  label: "Prices",
  /** Old tab ids (movers, items) open the matching view. */
  open(old) { view = old === "items" ? "all" : "moving"; },
  render() {
    return `<div class="seg psub" role="group" aria-label="Prices view">${Object.entries(VIEWS).map(([k, [l]]) => `<button type="button" data-pv="${k}" aria-pressed="${k === view}">${l}</button>`).join("")}</div>`
      + VIEWS[view][1].render();
  },
  mount(root) {
    root.querySelectorAll("[data-pv]").forEach(b => b.onclick = () => {
      if (b.dataset.pv === view) return;
      view = b.dataset.pv;
      try { localStorage.setItem("prices.view", view); } catch {}
      root.dispatchEvent(new CustomEvent("rerender", { bubbles: true }));
    });
    // each view docks its own selection
    VIEWS[view][1].mount?.(root);
  },
};
