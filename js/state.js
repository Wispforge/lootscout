// Shared mutable state. Tabs read from it; app.js writes to it.
import { GAMES } from "./games.js";
import { money } from "./money.js";
export const state = {
  snap: null,        // data/latest.json (farm categories)
  index: null,       // data/history/<slug>/index.json
  window: { k: "7d", custom: 36 },  // time window: a key from WINDOWS in js/timeline.js; custom = hours
  tl: null,          // the built timeline for that window (grid + loaded snapshots), see js/timeline.js
  compare: null,     // the history snapshot picked in "Compare with pull", or null
  unit: "c",         // all changes are plain chaos price changes
  sort: "long",      // score | short | mid | long (default: the whole window)
  since: "",         // history key "YYYY-MM-DD/HH" or ""
  tab: "farms",
  game: "poe1",     // "poe1" | "poe2" (?game= in the URL, localStorage "game")
};
/** The current game's config (js/games.js). */
export const G = () => GAMES[state.game];
/** Money helper for the current game's unit (chaos or exalted), see js/money.js. */
const moneys = {};
export const M = () => moneys[G().unit] ??= money(G().unit);
