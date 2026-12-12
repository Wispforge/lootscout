// Tooltips for elements with data-tip="text" (the "i" buttons in Flips, the unid tag): hover, keyboard focus or tap.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function initGlossary() {
  const tip = $("tip");
  let cur = null, touch = false;
  const hide = () => { if (!cur) return; tip.hidden = true; tip.classList.remove("gtip"); cur = null; };
  const show = el => {
    cur = el;
    tip.innerHTML = esc(el.dataset.tip);
    tip.classList.add("gtip"); tip.hidden = false;
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)) + "px";
    tip.style.top = (r.top - th - 10 < 8 ? r.bottom + 10 : r.top - th - 10) + "px";
  };
  const target = ev => ev.target.closest?.("[data-tip]");
  document.addEventListener("pointerover", ev => { if (ev.pointerType === "touch") return; const t = target(ev); if (t && t !== cur) show(t); else if (!t) hide(); });
  document.addEventListener("focusin", ev => { const t = target(ev); if (t) show(t); else hide(); });
  document.addEventListener("pointerdown", ev => { touch = ev.pointerType === "touch"; if (touch && !target(ev)) hide(); }, true);
  // On touch, tapping a tip shows it instead of also opening the row it sits in.
  document.addEventListener("click", ev => {
    const t = target(ev); if (!t || !touch || t.closest("button.lnk,select,a")) return;
    ev.stopPropagation(); ev.preventDefault();
    if (cur === t) hide(); else show(t);
  }, true);
  document.addEventListener("scroll", hide, { passive: true, capture: true });
  addEventListener("keydown", ev => { if (ev.key === "Escape") hide(); });
}
