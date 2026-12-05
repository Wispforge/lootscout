// Shared mutable state. Tabs read from it; app.js writes to it.
export const state = {
  snap: null,        // data/latest.json (farm categories)
  index: null,       // data/history/<slug>/index.json
  window: { k: "24h", custom: 36 },  // time window: a key from WINDOWS in js/timeline.js; custom = hours
  tl: null,          // the built timeline for that window (grid + loaded snapshots), see js/timeline.js
  compare: null,     // the history snapshot picked in "Compare with pull", or null
  unit: "rel",       // rel | div | c
  sort: "score",     // score | short | mid | long
  since: "",         // history key "YYYY-MM-DD/HH" or ""
  tab: "farms",
};
