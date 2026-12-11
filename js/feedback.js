// Suggestions popup and the footer's support link. Any element with data-fb opens the popup; a non-empty
// data-fb is what the report is about (an item, farm or boss). Messages go to the owner's email through Web3Forms.
import { state } from "./state.js";
import { $, esc } from "./ui.js";
import { WEB3FORMS_KEY, KOFI_URL, LOCAL } from "./site.js";

const on = !!WEB3FORMS_KEY || LOCAL;
/** Drawer link: "Something wrong?" about one item, farm or boss. */
export const reportLink = about => on ? `<button type="button" class="lnk fblink" data-fb="${esc(about)}">Something wrong? Tell me</button>` : "";

let about = "", sending = false, opener = null;
const dlg = document.createElement("dialog");
dlg.className = "fb";
dlg.setAttribute("aria-labelledby", "fbtitle");
dlg.innerHTML = `<form>
  <header class="ph"><h2 id="fbtitle"></h2><button type="button" class="x" aria-label="Close">✕</button></header>
  <p class="small mute" id="fbabout"></p>
  <label><span>Message</span><textarea name="message" rows="5" maxlength="3000" required></textarea></label>
  <label><span>Your email (optional, only if you want a reply)</span><input name="email" type="email" maxlength="200" autocomplete="email"></label>
  <label class="fbhp" aria-hidden="true">Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label>
  <p class="small mute">Your message is sent through Web3Forms, with the game, league and tab you're on.</p>
  <div class="fbfoot"><p class="small" id="fbstatus" role="status"></p><button type="submit" class="fbsend">Send</button></div>
</form>`;
const form = dlg.querySelector("form"), msg = form.elements.message, send = dlg.querySelector(".fbsend");
const say = (t, bad) => { const p = dlg.querySelector("#fbstatus"); p.textContent = t; p.classList.toggle("bad", !!bad); };

function open(el) {
  opener = el;
  about = el.dataset.fb;
  dlg.querySelector("#fbtitle").textContent = about ? "Something wrong?" : "Suggestions";
  const ab = dlg.querySelector("#fbabout");
  ab.textContent = about ? "About: " + about : "";
  ab.hidden = !about;
  msg.placeholder = about ? "What looks wrong? A bad price, a missing drop…" : "An idea, a missing farm, a bug…";
  say("");
  dlg.showModal();
  msg.focus();
}

async function submit() {
  const message = msg.value.trim(), email = form.elements.email.value.trim();
  if (sending) return;
  if (!message) { say("Write a message first.", true); msg.focus(); return; }
  const done = () => { msg.value = ""; say(WEB3FORMS_KEY ? "Sent. Thank you!" : "Test mode: no key in js/site.js, nothing was sent."); };
  if (form.elements.website.value) { done(); return; }   // only a bot fills the hidden field
  const body = {
    access_key: WEB3FORMS_KEY, from_name: "LootScout",
    subject: about ? `LootScout report: ${about}` : "LootScout suggestion",
    message, ...(email && { email }), ...(about && { about }),
    game: state.game, league: state.snap?.league || "", tab: state.tab, prices: state.snap?.t || "",
  };
  if (!WEB3FORMS_KEY) { console.info("feedback (test mode)", body); done(); return; }
  sending = send.disabled = true;
  say("Sending…");
  try {
    const r = await fetch("https://api.web3forms.com/submit", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
    });
    const j = await r.json().catch(() => null);
    if (r.ok && j?.success) done();
    else say(r.status === 429 ? "Too many messages right now. Your text is still here, try again later." : "Could not send it. Your text is still here, try again later.", true);
  } catch { say("Could not send it. Check your connection or ad blocker; your text is still here.", true); }
  sending = send.disabled = false;
}

export function initFeedback() {
  document.body.append(dlg);
  $("fbbtn").hidden = !on;
  const k = $("kofi");
  k.hidden = !KOFI_URL && !LOCAL;
  k.href = KOFI_URL || "https://ko-fi.com/";
  $("support").hidden = $("fbbtn").hidden && k.hidden;
  document.addEventListener("click", ev => { const el = ev.target.closest?.("[data-fb]"); if (el) open(el); });
  form.addEventListener("submit", ev => { ev.preventDefault(); submit(); });
  dlg.querySelector(".x").onclick = () => dlg.close();
  // a click that starts and ends on the backdrop closes it (a draft is kept); the form fills the whole dialog box
  let downOn = null;
  dlg.addEventListener("pointerdown", ev => { downOn = ev.target; });
  dlg.addEventListener("click", ev => { if (ev.target === dlg && downOn === dlg) dlg.close(); });
  dlg.addEventListener("keydown", ev => ev.stopPropagation());   // Esc and arrows must not also drive the drawer underneath
  dlg.addEventListener("close", () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); });
}
