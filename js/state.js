// Shared mutable state. Tabs read from it; app.js writes to it.
export const state = {
  snap: null,        // data/latest.json (farm categories)
  index: null,       // data/history/<slug>/index.json
  window: { k: "7d", custom: 36 },  // time window: a key from WINDOWS in js/timeline.js; custom = hours
  tl: null,          // the built timeline for that window (grid + loaded snapshots), see js/timeline.js
  compare: null,     // the history snapshot picked in "Compare with pull", or null
  unit: "c",         // changes are plain chaos price changes (the rel/div options were removed Dec 2026)
  sort: "long",      // score | short | mid | long (default: the whole window)
  since: "",         // history key "YYYY-MM-DD/HH" or ""
  tab: "farms",
};
