// Entry point: loads prices, builds the time window, draws the toolbar, tabs and the open tab.
// New tab: js/tabs/<name>.js exporting {id, label, render(), mount?(root)}, then add it to TABS.
import { state } from "./state.js";
import { loadLatest, loadIndex, loadSnapshot, compareChoices, keyTime } from "./data.js";
import { find, changes, market } from "./metrics.js";
import { WINDOWS, buildTimeline, priceSeries } from "./timeline.js";
import { $, esc, pct, num, ago, initTooltips } from "./ui.js";
import { initSort, clearSorts } from "./sort.js";
import { initGlossary, renderGuide, toggleGuide, gl } from "./glossary.js";
import { openItem, openFarm, closeDetail, refreshDetail, setDock } from "./detail.js";
const TABS = [
  { id: "farms", label: "Farms", load: () => import("./tabs/farms.js") },
  { id: "prices", label: "Prices", load: () => import("./tabs/prices.js") },
  { id: "bossev", label: "Bosses", load: () => import("./tabs/bossev.js") },
  { id: "flips", label: "Flips", load: () => import("./tabs/flips.js") },
  { id: "invest", label: "Investments", load: () => import("./tabs/invest.js") },
];
const loading = {};
const tabMod = t => loading[t.id] ??= t.load().then(m => (t.mod = m.default))
  .catch(e => { delete loading[t.id]; status("Could not load this tab: " + e.message); throw e; });
const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };

/** Header chips: league, divine price, last update. The market facts live in Options. */
function renderStats() {
  const snap = state.snap, tl = state.tl, L = tl.labels;
  const d = find("Currency", "Divine Orb"), ds = d && priceSeries("Currency", d), dch = ds ? changes(ds) : {};
  const age = (Date.now() - Date.parse(snap.t)) / 36e5;
  $("stats").innerHTML = `<span class="pill"><span class="plbl">League</span> <b>${esc(snap.league)}</b></span><span class="pill">1 Divine <b>${num(snap.div)}c</b></span>`;
  $("agetxt").textContent = ago(snap.t);
  $("age").classList.toggle("warn", age > 3);
  $("mfacts").innerHTML = `<span class="olbl">Market, last ${L.long}</span>`
    + `<span${gl("divine")} tabindex="0">Divine Orb in chaos</span> <span>${L.short} ${pct(dch.short)} · ${L.long} ${pct(dch.long)}</span>`
    + `<span${gl("market")} tabindex="0">Typical item in chaos</span> <span>${L.long} ${pct(1 / market()[0] - 1)}</span>`;
}

function render(animate) {
  if (!state.snap || !state.tl) return;
  heading();
  renderStats();
  if (!$("guide").hidden) renderGuide();
  const tab = TABS.find(t => t.id === state.tab) || TABS[0];
  if (!tab.mod) { tabMod(tab).then(() => { if ((TABS.find(t => t.id === state.tab) || TABS[0]) === tab) render(animate); }, () => {}); return; }
  const root = $("view");
  root.innerHTML = tab.mod.render();
  setDock(null);   // a tab with a docked detail pane sets it again in mount
  tab.mod.mount?.(root);
  if (animate) { root.classList.remove("enter"); void root.offsetWidth; root.classList.add("enter"); }
}

/** body[data-tab] lets the CSS adapt the toolbar per tab (Flips has no time window). */
function heading() {
  const tab = TABS.find(t => t.id === state.tab) || TABS[0];
  document.body.dataset.tab = tab.id;
}

function renderTabs() {
  $("tabs").innerHTML = TABS.map(t => `<button role="tab" data-k="${t.id}" aria-selected="${t.id === state.tab}">${esc(t.label)}</button>`).join("");
  $("tabs").querySelectorAll("button").forEach(b => b.onclick = () => { closeDetail(); state.tab = b.dataset.k; store("tab", state.tab); renderTabs(); render(true); });
}

/** "Sort by" names the three horizons of the current window, e.g. 3h / 10h / 24h. */
function sortOptions() {
  const L = state.tl.labels;
  $("sort").innerHTML = `<option value="long">Change, last ${L.long} (whole range)</option><option value="mid">Change, last ${L.mid}</option><option value="short">Change, last ${L.short}</option><option value="score">Trend (last ${L.short} and ${L.mid})</option>`;
  $("sort").value = state.sort;
}

function sinceOptions() {
  const cur = state.since;
  const opts = state.index ? compareChoices(state.index, state.snap.t) : [];
  const fmt = k => new Date(keyTime(k)).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  $("since").innerHTML = '<option value="">Off</option>' + opts.map(o => `<option value="${esc(o.key)}">${o.hours < 48 ? o.hours + " h" : o.hours / 24 + " days"} ago · ${esc(fmt(o.key))}</option>`).join("");
  $("since").value = opts.some(o => o.key === cur) ? cur : "";
  if ($("since").value !== cur) { state.since = ""; state.compare = null; }
}

function status(msg) { $("status").textContent = msg; }
/** The age of the prices is on the Updated chip; the status line only speaks up for loading and problems. */
function updatedLine() { if (state.snap) status(state.snap.failed?.length ? `Could not load ${state.snap.failed.join(", ")} last pull, older values shown.` : ""); }

function coverageLine() {
  const n = state.tl.note, el = $("coverage");
  el.className = "coverage small" + (n.warn ? " warn" : "");
  el.innerHTML = `<i aria-hidden="true">${n.warn ? "◆" : "◇"}</i> ${esc(n.text)}`;
  el.hidden = false;
}

/** Rebuild the window grid (downloads only the hourly snapshots it needs), then redraw. */
let buildId = 0;
async function rebuild() {
  const id = ++buildId;
  $("window").disabled = true;
  $("winseg").setAttribute("aria-busy", "true");
  try {
    const tl = await buildTimeline((done, total) => { if (id === buildId && total) status(`Loading ${done} of ${total} hourly pulls…`); });
    if (id !== buildId) return;
    state.tl = tl;
    sortOptions();
    coverageLine();
    render();
    refreshDetail();
    updatedLine();
  } finally { if (id === buildId) { $("window").disabled = false; $("winseg").removeAttribute("aria-busy"); } }
}

async function load() {
  try {
    state.snap = await loadLatest();
    state.index = await loadIndex(state.snap.slug);
    sinceOptions();
    await rebuild();
  } catch (e) {
    status("Could not load prices: " + e.message);
    if (!state.snap) $("view").innerHTML = '<p class="note">No prices published yet.</p>';
  }
}

// ---- window picker: three buttons up front, every other window under Options ----
const QUICK = ["24h", "3d", "7d", "league"];
const QUICK_LABEL = { "24h": "24h", "3d": "3 days", "7d": "7 days", league: "League start" };
function windowButtons() {
  const k = state.window.k, other = !QUICK.includes(k) && WINDOWS.find(w => w.k === k);
  const label = other ? (k === "custom" ? "Last " + $("cnum").value + " " + ($("cunit").value === "d" ? "days" : "hours") : other.label) : "";
  $("winseg").innerHTML = QUICK.map(q => `<button type="button" data-w="${q}" aria-pressed="${q === k}"${q === "league" ? ' data-tip="Everything since the league started"' : ""}>${QUICK_LABEL[q]}</button>`).join("")
    + (other ? `<button type="button" data-w="${esc(k)}" aria-pressed="true" class="wother" title="Change under Options">${esc(label)}</button>` : "");
  $("winseg").querySelectorAll("button").forEach(b => b.onclick = () => {
    if (b.classList.contains("wother")) { toggleOpts(true); return; }
    setWindow(b.dataset.w);
  });
}
function setWindow(k) {
  if (state.window.k === k) return;
  state.window.k = k;
  $("window").value = k;
  $("custom").hidden = k !== "custom";
  store("window", JSON.stringify(state.window));
  windowButtons();
  if (state.snap) rebuild();
}
function windowControls() {
  $("window").innerHTML = WINDOWS.map(w => `<option value="${w.k}">${esc(w.label)}</option>`).join("");
  $("window").value = state.window.k;
  const c = state.window.custom, days = c >= 48 && c % 24 === 0;
  $("cnum").value = days ? c / 24 : c;
  $("cunit").value = days ? "d" : "h";
  $("custom").hidden = state.window.k !== "custom";
  windowButtons();
}
function setCustom() {
  const n = Number($("cnum").value), h = Math.round(n * ($("cunit").value === "d" ? 24 : 1));
  if (!(h >= 3 && h <= 2160)) { $("cnum").setCustomValidity("Between 3 hours and 90 days"); $("cnum").reportValidity(); return; }
  $("cnum").setCustomValidity("");
  state.window.custom = h;
  store("window", JSON.stringify(state.window));
  windowButtons();
  if (state.snap) rebuild();
}

// ---- Options popover ----
function toggleOpts(open) {
  $("opts").hidden = !open;
  $("optbtn").setAttribute("aria-expanded", open);
  $("optbtn").classList.toggle("on", open);
}
document.addEventListener("pointerdown", ev => {
  if ($("opts").hidden || ev.target.closest?.("#opts,#optbtn,#winseg,#tip")) return;
  toggleOpts(false);
});
addEventListener("keydown", ev => { if (ev.key === "Escape" && !$("opts").hidden) { toggleOpts(false); $("optbtn").focus(); } });

// ---- start ----
initTooltips();
initGlossary();
initSort();
// "How to read this" (the ? button): closed unless the visitor left it open.
$("guidebtn").onclick = () => toggleGuide($("guide").hidden);
$("optbtn").onclick = () => toggleOpts($("opts").hidden);
if (read("guide") === "1") { $("guide").hidden = false; $("guidebtn").setAttribute("aria-expanded", "true"); $("guidebtn").classList.add("on"); renderGuide(); }
{ let t = read("tab"); if (t === "movers" || t === "items") { const old = t; tabMod(TABS[1]).then(p => p.open(old), () => {}); t = "prices"; } if (TABS.some(x => x.id === t)) state.tab = t; }
tabMod(TABS.find(t => t.id === state.tab) || TABS[0]).catch(() => {});   // start loading the open tab alongside the prices
try { const w = JSON.parse(read("window")); if (WINDOWS.some(x => x.k === w?.k)) state.window = { k: w.k, custom: Number(w.custom) || 36 }; } catch {}
renderTabs();
windowControls();
$("window").onchange = e => setWindow(e.target.value);
$("cnum").onchange = setCustom;
$("cunit").onchange = setCustom;
$("sort").onchange = e => { state.sort = e.target.value; clearSorts(); render(); };
$("since").onchange = async e => {
  state.since = e.target.value;
  if (!state.since) { state.compare = null; render(); return; }
  status("Loading that pull…");
  try { state.compare = await loadSnapshot(state.snap.slug, state.since); updatedLine(); }
  catch (err) { state.compare = null; status("Could not load that pull: " + err.message); }
  render();
};
$("scrim").onclick = closeDetail;
$("view").addEventListener("rerender", () => render(true));   // a tab switching its own sub-view (Prices)
// any [data-item="Category|id"] or [data-farm="name"] opens the detail panel
document.addEventListener("click", ev => {
  const t = ev.target.closest?.("[data-item],[data-farm]");
  if (!t || !state.tl) return;
  ev.preventDefault();
  if (t.dataset.item) { const i = t.dataset.item.indexOf("|"); openItem(t.dataset.item.slice(0, i), t.dataset.item.slice(i + 1)); }
  else openFarm(t.dataset.farm);
});
setInterval(() => { if (state.snap && state.tl) renderStats(); }, 60e3);
load();
