// Boss data for the "Bosses" tab: entry items and drop lists, with sources.
// Read by the site (js/tabs/bossev.js) and by scripts/fetch.mjs (to know which uniques, gems and
// viscera to keep hourly prices for). Plain data, no browser or Node APIs.
//
// - No drop rates: GGG publishes none and no public source gives per-kill rates for
//   pinnacle drops, so the tab tracks price movement only, not profit per kill.
// - Names must match poe.ninja exactly. Items poe.ninja does not price show as "not priced".
// - Every list names its sources (keys of SOURCES).
//
// Checked 2026-12-01. Update when a patch changes drops (CLAUDE.md, "Bosses").

export const SOURCES = {
  "maxroll-shaper": { t: "Maxroll, The Shaper boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/the-shaper-boss-guide" },
  "maxroll-elder": { t: "Maxroll, The Elder boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/the-elder-boss-guide" },
  "maxroll-uber-elder": { t: "Maxroll, The Uber Elder boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/the-uber-elder-boss-guide" },
  "maxroll-sirus": { t: "Maxroll, Sirus boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/sirus-awakener-of-worlds-boss-guide" },
  "maxroll-maven": { t: "Maxroll, The Maven boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/the-maven-boss-guide" },
  "maxroll-exarch": { t: "Maxroll, The Searing Exarch boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/the-searing-exarch-boss-guide" },
  "maxroll-eater": { t: "Maxroll, The Eater of Worlds boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/the-eater-of-worlds-boss-guide" },
  "maxroll-cortex": { t: "Maxroll, Venarius (Cortex) boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/cortex" },
  "maxroll-dread": { t: "Maxroll, Incarnation of Dread guide (3.26, 18 Jul 2025)", u: "https://maxroll.gg/poe/bosses/incarnation-of-dread-boss-guide" },
  "maxroll-fear": { t: "Maxroll, Incarnation of Fear guide (3.26, 18 Jul 2025)", u: "https://maxroll.gg/poe/bosses/incarnation-of-fear-boss-guide" },
  "maxroll-neglect": { t: "Maxroll, Incarnation of Neglect guide (3.26, 18 Jul 2025)", u: "https://maxroll.gg/poe/bosses/incarnation-of-neglect-boss-guide" },
  "maxroll-black-star": { t: "Maxroll, The Black Star boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/the-black-star-boss-guide" },
  "maxroll-hunger": { t: "Maxroll, The Infinite Hunger boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/the-infinite-hunger-boss-guide" },
  "maxroll-catarina": { t: "Maxroll, Catarina boss guide (updated 3 Mar 2026)", u: "https://maxroll.gg/poe/bosses/catarina-master-of-undeath" },
  "poedb-shaper": { t: "poedb, The Shaper (unique list)", u: "https://poedb.tw/us/The_Shaper" },
  "poedb-elder": { t: "poedb, The Elder (unique list)", u: "https://poedb.tw/us/The_Elder" },
  "poedb-maven": { t: "poedb, The Maven (unique list)", u: "https://poedb.tw/us/The_Maven" },
  "poedb-exarch": { t: "poedb, The Searing Exarch (unique list)", u: "https://poedb.tw/us/The_Searing_Exarch" },
  "poedb-eater": { t: "poedb, The Eater of Worlds (unique list)", u: "https://poedb.tw/us/The_Eater_of_Worlds" },
  "poedb-venarius": { t: "poedb, Venarius (unique list)", u: "https://poedb.tw/us/Venarius" },
  "atlasplanner-viscera": { t: "PoE Atlas Planner, 3.30 Pinnacle Viscera (checked 24 Nov 2026)", u: "https://poeatlasplanner.com/guides/pinnacle-viscera" },
  "vtomes-viscera": { t: "Vtomes, 3.30 Pinnacle Viscera (checked 21 Nov 2026)", u: "https://vtomes.com/poe/guides/3-30-pinnacle-viscera/" },
  "iggm-coven-queen": { t: "IGGM, 3.30 Grim Fates and Coven Queen", u: "https://www.iggm.com/news/poe-3-30-farm-currency-with-grim-fates-coven-queen" },
};

/** Sold unidentified, so priced unidentified (official trade site, see scripts/fetch.mjs), not at
 *  poe.ninja's identified price. Add names here when an item trades mostly unid. */
export const UNID = ["Forbidden Flame", "Forbidden Flesh", "Sublime Vision", "Impossible Escape", "Thread of Hope", "Rational Doctrine", "Dissolution of the Flesh", "Melding of the Flesh"];

/** Viscera drop only from bosses with a Grim Fate (both 3.30 viscera guides). */
export const VISCERA_SRC = ["atlasplanner-viscera", "vtomes-viscera"];

/** Uber entry: Maxroll (Mar 2026) says 5 fragments; the 3.30 viscera guides say 4. Check in game. */
const UBER_QTY = 5;
const UBER_QTY_NOTE = "Maxroll (Mar 2026) lists 5 fragments for uber entry; the 3.30 viscera guides say 4. Using 5.";
const uber = (frag, src) => ({ entry: [[frag, UBER_QTY]], entryNote: UBER_QTY_NOTE, entrySrc: src });

/**
 * id, name, tier ("pinnacle" | "uber" | "other"), entry: [[name, qty]], entrySrc, entryNote?,
 * drops: [names] (boss-specific uniques), extra?: [names] (fragments, keys, curios, gems), src (for
 * drops and extra), viscera?: name (only with a Grim Fate), sameAs?: id (drops copied from), note?
 */
export const BOSSES_DATA = [
  { id: "shaper", name: "The Shaper", tier: "pinnacle",
    entry: [["Fragment of the Hydra", 1], ["Fragment of the Chimera", 1], ["Fragment of the Phoenix", 1], ["Fragment of the Minotaur", 1]], entrySrc: ["atlasplanner-viscera"],
    drops: ["Dying Sun", "Shaper's Touch", "Solstice Vigil", "Voidwalker"], extra: ["Fragment of Knowledge", "Fragment of Shape"],
    src: ["maxroll-shaper", "poedb-shaper"], viscera: "Shaper's Head", note: "One of Fragment of Knowledge / Shape is guaranteed (Maxroll)." },
  { id: "uber-shaper", name: "Uber Shaper", tier: "uber", ...uber("Cosmic Fragment", ["maxroll-shaper"]),
    drops: ["Sublime Vision", "Entropic Devastation", "Echoes of Creation", "Starforge", "The Tides of Time"], extra: ["Cosmic Reliquary Key", "Fragment of Knowledge", "Fragment of Shape"],
    src: ["maxroll-shaper", "poedb-shaper"], viscera: "Greater Shaper's Head" },
  { id: "elder", name: "The Elder", tier: "pinnacle",
    entry: [["Fragment of Purification", 1], ["Fragment of Enslavement", 1], ["Fragment of Eradication", 1], ["Fragment of Constriction", 1]], entrySrc: ["poedb-elder"],
    drops: ["Blasphemer's Grasp", "Cyclopean Coil", "Hopeshredder", "Nebuloch", "Shimmeron", "Impresence"], extra: ["Fragment of Terror", "Fragment of Emptiness"],
    src: ["maxroll-elder", "poedb-elder"], note: "One of Fragment of Terror / Emptiness is guaranteed (Maxroll). 2-mod Watcher's Eye also drops; its price depends on the mods, so it is not tracked." },
  { id: "uber-elder", name: "Uber Elder (Shaper + Elder)", tier: "pinnacle",
    entry: [["Fragment of Knowledge", 1], ["Fragment of Shape", 1], ["Fragment of Terror", 1], ["Fragment of Emptiness", 1]], entrySrc: ["maxroll-uber-elder", "vtomes-viscera"],
    drops: ["Disintegrator", "Indigon", "Mark of the Elder", "Mark of the Shaper", "Voidfletcher"],
    src: ["maxroll-uber-elder"], viscera: "Elder's Head", note: "3-mod Watcher's Eye also drops; not tracked (price depends on the mods)." },
  { id: "uber-uber-elder", name: "Uber Uber Elder", tier: "uber", ...uber("Decaying Fragment", ["maxroll-uber-elder"]),
    drops: ["Call of the Void", "The Eternity Shroud", "Soul Ascension", "The Devourer of Minds", "Voidforge", "Sublime Vision", "Impresence"], extra: ["Decaying Reliquary Key", "Curio of Decay"],
    src: ["maxroll-uber-elder", "poedb-elder"], viscera: "Greater Elder's Head" },
  { id: "sirus", name: "Sirus", tier: "pinnacle",
    entry: [["Baran's Crest", 1], ["Veritania's Crest", 1], ["Al-Hezmin's Crest", 1], ["Drox's Crest", 1]], entrySrc: ["maxroll-sirus", "atlasplanner-viscera"],
    drops: ["Crown of the Inward Eye", "Hands of the High Templar", "The Burden of Truth", "Thread of Hope"],
    src: ["maxroll-sirus"], viscera: "Sirus' Head", note: "Thread of Hope is priced as any ring size." },
  { id: "uber-sirus", name: "Uber Sirus", tier: "uber", ...uber("Awakening Fragment", ["maxroll-sirus"]),
    drops: ["Oriath's End", "The Tempest Rising", "Thread of Hope", "The Saviour"], extra: ["Oubliette Reliquary Key"],
    src: ["maxroll-sirus"], viscera: "Greater Sirus' Head", note: "The uber Thread of Hope is the Massive ring; poe.ninja does not split ring sizes." },
  { id: "maven", name: "The Maven", tier: "pinnacle",
    entry: [["The Maven's Writ", 1]], entrySrc: ["maxroll-maven"],
    drops: ["Legacy of Fury", "Graven's Secret", "Arn's Anguish", "Olesya's Delight", "Doppelgänger Guise", "Echoforge"],
    src: ["maxroll-maven", "poedb-maven"], viscera: "Maven's Orrery" },
  { id: "uber-maven", name: "Uber Maven", tier: "uber", ...uber("Reality Fragment", ["maxroll-maven"]),
    drops: ["Viridi's Veil", "Impossible Escape", "Progenesis", "Grace of the Goddess"], extra: ["Awakened Empower Support", "Awakened Enlighten Support", "Awakened Enhance Support", "Shiny Reliquary Key", "Curio of Potential"],
    src: ["maxroll-maven", "poedb-maven"], viscera: "Greater Maven's Orrery", note: "Awakened gems priced at level 1, no quality." },
  { id: "exarch", name: "The Searing Exarch", tier: "pinnacle",
    entry: [["Incandescent Invitation", 1]], entrySrc: ["maxroll-exarch"],
    drops: ["Dawnbreaker", "Dawnstrider", "Dissolution of the Flesh"], extra: ["Forbidden Flame"],
    src: ["maxroll-exarch", "poedb-exarch"], viscera: "Searing Exarch's Descry" },
  { id: "uber-exarch", name: "Uber Searing Exarch", tier: "uber", ...uber("Blazing Fragment", ["maxroll-exarch"]),
    drops: ["The Annihilating Light", "Annihilation's Approach", "Crystallised Omniscience", "The Celestial Brace"], extra: ["Forbidden Flame", "Archive Reliquary Key", "Curio of Absorption"],
    src: ["maxroll-exarch", "poedb-exarch"], viscera: "Greater Searing Exarch's Descry", note: "Forbidden Flame is the generic price; ones with a wanted notable sell for far more." },
  { id: "eater", name: "The Eater of Worlds", tier: "pinnacle",
    entry: [["Screaming Invitation", 1]], entrySrc: ["maxroll-eater"],
    drops: ["The Gluttonous Tide", "Inextricable Fate", "Melding of the Flesh"], extra: ["Forbidden Flesh"],
    src: ["maxroll-eater", "poedb-eater"], viscera: "Eater of Worlds' Head" },
  { id: "uber-eater", name: "Uber Eater of Worlds", tier: "uber", ...uber("Devouring Fragment", ["maxroll-eater"]),
    drops: ["Ashes of the Stars", "Nimis", "Ravenous Passion"], extra: ["Forbidden Flesh", "Visceral Reliquary Key", "Curio of Consumption"],
    src: ["maxroll-eater", "poedb-eater"], viscera: "Greater Eater of Worlds' Head" },
  { id: "venarius", name: "Venarius (Cortex)", tier: "pinnacle",
    entry: [["Cortex", 1]], entrySrc: ["maxroll-cortex"],
    drops: ["Offering to the Serpent", "Perepiteia", "Garb of the Ephemeral", "Bottled Faith"],
    src: ["maxroll-cortex", "poedb-venarius"], viscera: "Venarius' Scripture" },
  { id: "uber-venarius", name: "Uber Venarius", tier: "uber", ...uber("Synthesising Fragment", ["maxroll-cortex"]),
    drops: ["Mask of the Tribunal", "Nebulis", "Rational Doctrine", "Circle of Ambition", "The Apostate"], extra: ["Forgotten Reliquary Key"],
    src: ["maxroll-cortex", "poedb-venarius"], viscera: "Greater Venarius' Scripture" },
  { id: "dread", name: "Incarnation of Dread", tier: "pinnacle",
    entry: [["Echo of Reverence", 1]], entrySrc: ["maxroll-dread", "atlasplanner-viscera"],
    drops: ["Whispers of Infinity", "The Dark Monarch", "Seven Teachings", "Wine of the Prophet"],
    src: ["maxroll-dread"], viscera: "Incarnation of Dread's Head", note: "Maxroll: one of these per kill; Whispers / Dark Monarch common, Seven Teachings rare, Wine of the Prophet extremely rare." },
  { id: "fear", name: "Incarnation of Fear", tier: "pinnacle",
    entry: [["Echo of Trauma", 1]], entrySrc: ["maxroll-fear", "atlasplanner-viscera"],
    drops: ["Servant of Decay", "Coiling Whisper", "Enmity's Embrace", "Starcaller"],
    src: ["maxroll-fear"], viscera: "Incarnation of Fear's Head", note: "Maxroll: one of these per kill; Servant / Coiling common, Enmity's Embrace rare, Starcaller very rare." },
  { id: "neglect", name: "Incarnation of Neglect", tier: "pinnacle",
    entry: [["Echo of Loneliness", 1]], entrySrc: ["maxroll-neglect", "atlasplanner-viscera"],
    drops: ["Betrayal's String", "Arkhon's Tools", "Venarius' Astrolabe", "Legacy of the Rose"],
    src: ["maxroll-neglect"], viscera: "Incarnation of Neglect's Cube", note: "Maxroll: one of these per kill; String / Tools common, Astrolabe very rare, Legacy of the Rose extremely rare." },
  ...[["dread", "Dread", "Reverent Fragment", "Greater Incarnation of Dread's Head"], ["fear", "Fear", "Traumatic Fragment", "Greater Incarnation of Fear's Head"], ["neglect", "Neglect", "Lonely Fragment", "Greater Incarnation of Neglect's Cube"]].map(([id, n, frag, vis]) => ({
    id: "uber-" + id, name: "Uber Incarnation of " + n, tier: "uber", sameAs: id, ...uber(frag, ["atlasplanner-viscera"]), viscera: vis,
    note: "No source lists a separate uber drop list, so the normal fight's drops are shown.",
  })),
  { id: "black-star", name: "The Black Star", tier: "other",
    entry: [["Polaric Invitation", 1]], entrySrc: ["maxroll-black-star"],
    drops: ["Polaric Devastation", "Sudden Dawn", "The Eternal Struggle"], src: ["maxroll-black-star"] },
  { id: "infinite-hunger", name: "The Infinite Hunger", tier: "other",
    entry: [["Writhing Invitation", 1]], entrySrc: ["maxroll-hunger"],
    drops: ["Black Zenith", "Ceaseless Feast", "The Eternal Struggle", "Choking Guilt"], src: ["maxroll-hunger"] },
  { id: "catarina", name: "Catarina", tier: "other",
    entry: [["Syndicate Medallion", 1]], entrySrc: [],
    entryNote: "Entry as in the Boss entry tab (Syndicate Medallion). Maxroll (Mar 2026) says you start the fight by talking to Jun; check whether 3.30 needs the medallion.",
    drops: ["Cinderswallow Urn", "Bitterbind Point", "Cane of Kulemak", "The Queen's Hunger", "The Devouring Diadem"], src: ["maxroll-catarina"] },
  { id: "coven-queen", name: "Coven Queen", tier: "other",
    entry: [["Cursed Poppet", 1]], entrySrc: ["iggm-coven-queen"],
    drops: ["The Covetous Dark"], extra: ["Coven Queen's Crown"], src: ["iggm-coven-queen"],
    note: "3.30 league boss. Coven Queen's Crown (viscera) is priced at the median of its mod variants." },
];

/** Drop lists with sameAs resolved: {drops, extra, src}. */
export function dropsOf(b, all = BOSSES_DATA) {
  const s = b.sameAs ? all.find(x => x.id === b.sameAs) : b;
  return { drops: s.drops || [], extra: s.extra || [], src: s.src || [] };
}

/** Every item name the tab may price, for scripts/fetch.mjs. */
export function bossItemNames(all = BOSSES_DATA) {
  const s = new Set();
  for (const b of all) {
    for (const [n] of b.entry) s.add(n);
    const d = dropsOf(b, all);
    for (const n of [...d.drops, ...d.extra]) s.add(n);
    if (b.viscera) s.add(b.viscera);
  }
  return s;
}
