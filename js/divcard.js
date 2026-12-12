// Divination cards drawn like in the game: GGG's card frame (css/divcard.webp, 440×671) over the card's picture,
// with its name, stack size, reward and flavour text (data/cards.json, built by scripts/cardtext.mjs).
// Small ones stand in for an icon; hovering one, or the card's name, shows the whole card. The drawer shows it too.
import { ICON_EXT } from "./config.js";

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const art = i => `<img src="icons/${esc(i)}.${ICON_EXT}" alt="" loading="lazy">`;

/** Icon-sized card, `h` px tall. */
export const miniCard = (it, h) => `<span class="dcard mini" style="--w:${Math.round(h * 440 / 671)}px" data-card="${esc(it.id)}" data-n="${esc(it.n)}" data-i="${esc(it.i)}">${art(it.i)}</span>`;

let text = null, loading = null;
const load = () => loading ??= fetch("data/cards.json").then(r => r.ok ? r.json() : {}, () => ({})).then(j => (text = j));

const inner = (id, n, i) => {
  const [stack, reward, flav] = text?.[id] || [null, [], ""];
  return `${art(i)}<b class="dn">${esc(n)}</b>${stack ? `<span class="ds">${stack}</span>` : ""}<span class="dt"><span class="dr">${reward.map(l => `<span>${l.map(([c, t]) => `<i class="t-${c}">${esc(t)}</i>`).join(" ")}</span>`).join("")}</span>${flav ? `<span class="df${flav.length > 190 ? " long" : ""}">${esc(flav)}</span>` : ""}</span>`;
};
/** The whole card, `w` px wide. Its text arrives once data/cards.json has loaded. */
export function fullCard(it, w) {
  if (!text) load().then(() => document.querySelectorAll(".dcard.full[data-wait]").forEach(e => { e.innerHTML = inner(e.dataset.card, e.dataset.n, e.dataset.i); e.removeAttribute("data-wait"); }));
  return `<span class="dcard full" style="--w:${w}px" data-card="${esc(it.id)}" data-n="${esc(it.n)}" data-i="${esc(it.i)}"${text ? "" : " data-wait"}>${inner(it.id, it.n, it.i)}</span>`;
}

/** Whole card beside the pointer while it is over a small card or a card's name (mouse only). */
export function initCards() {
  let pop = null, cur = null;
  const hide = () => { pop?.remove(); pop = cur = null; };
  document.addEventListener("pointerover", ev => {
    if (ev.pointerType !== "mouse") return;
    const name = ev.target.closest?.('button.lnk[data-item^="DivinationCard|"]');
    const card = name ? name.closest("td,span.n,.item")?.querySelector(".dcard.mini") : ev.target.closest?.(".dcard.mini");
    if (!card) return hide();
    if (card === cur) return;
    hide();
    cur = card;
    const W = 300, H = Math.round(W * 671 / 440), box = card.getBoundingClientRect(), right = (name || card).getBoundingClientRect().right + 14;
    document.body.insertAdjacentHTML("beforeend", `<div class="cardpop">${fullCard({ id: card.dataset.card, n: card.dataset.n, i: card.dataset.i }, W)}</div>`);
    pop = document.body.lastElementChild;
    pop.style.left = (right + W + 8 < innerWidth ? right : Math.max(8, box.left - W - 14)) + "px";
    pop.style.top = Math.max(8, Math.min(innerHeight - H - 8, box.top + box.height / 2 - H / 2)) + "px";
  });
  document.addEventListener("scroll", hide, { passive: true, capture: true });
  document.addEventListener("pointerdown", hide, { passive: true });
  document.documentElement.addEventListener("pointerleave", hide);
}
