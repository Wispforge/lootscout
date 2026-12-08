// Editorial data for the Investments tab: which past leagues count and which items are watched.
// Read by scripts/dumps.mjs (to build data/invest/*.json) and by the tab. See CLAUDE.md.

/** Past softcore challenge leagues used for history, oldest first. `name` = poe.ninja dump name
 *  (https://poe.ninja/poe1/api/data/dumps) and the league's name inside the zip. Events (Phrecia,
 *  Ancestors) and Ruthless are left out. From Kalandra (3.19) on, the Divine Orb is the top currency
 *  in every league, so returns are measured in divines throughout (decided 2026-12-08).
 *  Add a league here once its dump appears (a few days after it ends), then run scripts/dumps.mjs. */
export const INVEST_LEAGUES = [
  { name: "Kalandra", patch: "3.19" },
  { name: "Sanctum", patch: "3.20" },
  { name: "Crucible", patch: "3.21" },
  { name: "Ancestor", patch: "3.22" },
  { name: "Affliction", patch: "3.23" },
  { name: "Necropolis", patch: "3.24" },
  { name: "Settlers", patch: "3.25", note: "Ran 10.5 months (Mercenaries was delayed); kept at full length." },
  { name: "Mercenaries", patch: "3.26" },
  { name: "Keepers", patch: "3.27" },
  { name: "Mirage", patch: "3.28" },
  { name: "Allflame", patch: "3.29" },
];

/** Watched items, approved 2026-12-08 (docs/INVESTMENTS-RESEARCH.md, "Proposed watch list").
 *  `keys`: the item's name in the dumps, "<Type>|<Name>[|<Variant>[|<Links>]]" (Type is "Currency" for the
 *  currency file, fragments included); several keys are merged day by day (each day takes the first key
 *  with a price), for renames and variant splits. `live`: "<Category>|<id>" in data/latest.json (or
 *  data/extra.json for uniques and gems) for this league. `g`: group (currency, fragment, invitation, card,
 *  unique, gem). `role`: hold / early / sell (see the comments). `notes`: what breaks or limits history.
 *  Dropped from the proposal: Polaric and Writhing Invitation (too thin), Fracturing and Awakener's Orb
 *  (rose in only 7 and 8 of 10 leagues). */
export const WATCH = [
  // Hold: bought around now, sold late in the league (usual peak day 85-118).
  { id: "mirror", n: "Mirror of Kalandra", g: "currency", role: "hold", live: "Currency|mirror", keys: ["Currency|Mirror of Kalandra"],
    notes: ["Very thin: in Allflame only 18 of 103 days had a High-confidence price."] },
  { id: "mirror-shard", n: "Mirror Shard", g: "currency", role: "hold", live: "Currency|mirror-shard", keys: ["Currency|Mirror Shard"] },
  { id: "hinekoras-lock", n: "Hinekora's Lock", g: "currency", role: "hold", live: "Currency|hinekoras-lock", keys: ["Currency|Hinekora's Lock"],
    notes: ["First priced in Ancestor (3.22): no history before."] },
  { id: "tainted-divine-teardrop", n: "Tainted Divine Teardrop", g: "currency", role: "hold", live: "Currency|tainted-divine-teardrop", keys: ["Currency|Tainted Divine Teardrop"] },
  { id: "tailoring-orb", n: "Tailoring Orb", g: "currency", role: "hold", live: "Currency|tailoring-orb", keys: ["Currency|Tailoring Orb"] },
  { id: "tempering-orb", n: "Tempering Orb", g: "currency", role: "hold", live: "Currency|tempering-orb", keys: ["Currency|Tempering Orb"] },
  { id: "sacred-lifeforce", n: "Sacred Crystallised Lifeforce", g: "currency", role: "hold", live: "Currency|sacred-lifeforce", keys: ["Currency|Sacred Crystallised Lifeforce"] },
  { id: "sacred-blossom", n: "Sacred Blossom", g: "fragment", role: "hold", live: "Fragment|sacred-blossom", keys: ["Currency|Sacred Blossom"],
    notes: ["Not in the Kalandra dump."] },
  { id: "house-of-mirrors", n: "House of Mirrors", g: "card", role: "hold", live: "DivinationCard|house-of-mirrors", keys: ["DivinationCard|House of Mirrors"],
    notes: ["No Allflame history: that dump has no divination cards."] },
  { id: "unrequited-love", n: "Unrequited Love", g: "card", role: "hold", live: "DivinationCard|unrequited-love", keys: ["DivinationCard|Unrequited Love"],
    notes: ["No Allflame history: that dump has no divination cards."] },
  { id: "the-immortal", n: "The Immortal", g: "card", role: "hold", live: "DivinationCard|the-immortal", keys: ["DivinationCard|The Immortal"],
    notes: ["No Allflame history: that dump has no divination cards."] },
  { id: "voices", n: "Voices (1 passive)", g: "unique", role: "hold", live: "UniqueJewel|voices-large-cluster-jewel", keys: ["UniqueJewel|Voices"],
    notes: ["Priced once a day on this site (uniques come from the daily extra pull)."] },
  { id: "original-sin", n: "Original Sin", g: "unique", role: "hold", live: "UniqueAccessory|original-sin-amethyst-ring", keys: ["UniqueAccessory|Original Sin"],
    notes: ["Less reliable bought late: from day 25 it rose in 6 of 9 leagues.","Not in the Kalandra or Crucible dumps.","Priced once a day on this site (uniques come from the daily extra pull)."] },
  { id: "awakened-enlighten", n: "Awakened Enlighten Support (level 1)", g: "gem", role: "hold", live: "SkillGem|awakened-enlighten-support-1", keys: ["SkillGem|Awakened Enlighten Support|1"],
    notes: ["Priced once a day on this site (gems come from the daily extra pull)."] },
  { id: "awakened-empower", n: "Awakened Empower Support (level 1)", g: "gem", role: "hold", live: "SkillGem|awakened-empower-support-1", keys: ["SkillGem|Awakened Empower Support|1"],
    notes: ["Priced once a day on this site (gems come from the daily extra pull)."] },
  { id: "awakened-enhance", n: "Awakened Enhance Support (level 1)", g: "gem", role: "hold", live: "SkillGem|awakened-enhance-support-1", keys: ["SkillGem|Awakened Enhance Support|1"],
    notes: ["Priced once a day on this site (gems come from the daily extra pull)."] },
  // Early: worth buying only in the first days of a league; usual peak day 38-64.
  { id: "incandescent-invitation", n: "Incandescent Invitation", g: "invitation", role: "early", live: "Invitation|incandescent-invitation", keys: ["Invitation|Incandescent Invitation"] },
  { id: "screaming-invitation", n: "Screaming Invitation", g: "invitation", role: "early", live: "Invitation|screaming-invitation", keys: ["Invitation|Screaming Invitation"] },
  { id: "offer-gift", n: "Gift to the Goddess", g: "fragment", role: "early", live: "Fragment|offer-gift", keys: ["Currency|Gift to the Goddess"] },
  // Sell: chase items that usually peak early and lose value in divines afterwards.
  { id: "headhunter", n: "Headhunter", g: "unique", role: "sell", live: "UniqueAccessory|headhunter-leather-belt", keys: ["UniqueAccessory|Headhunter"],
    notes: ["Priced once a day on this site (uniques come from the daily extra pull)."] },
  { id: "mageblood", n: "Mageblood (4 flasks)", g: "unique", role: "sell", live: "UniqueAccessory|mageblood-4-flasks-heavy-belt", keys: ["UniqueAccessory|Mageblood","UniqueAccessory|Mageblood|4 Flasks"],
    notes: ["Split into flask-count variants from Mirage day 60: history follows the 4-flask one after that.","Priced once a day on this site (uniques come from the daily extra pull)."] },
];
