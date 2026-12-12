// Per-game config: everything that differs between Path of Exile 1 and 2. fetch.mjs and the site both
// read it. PoE1's values moved here unchanged from js/config.js (Dec 2026), which re-exports them.
// Drop lists (FARMS) are editorial assumptions: see CLAUDE.md "Path of Exile 2" for PoE2's sources.

/* ======================= Path of Exile 1 (chaos) ======================= */
export const EX = ["Currency", "Fragment", "DivinationCard", "Essence", "Fossil", "Resonator", "DeliriumOrb", "Oil", "Thread", "Artifact", "Omen", "Tattoo", "Runegraft", "AllflameEmber", "Astrolabe", "EnshroudingCrystal", "Ducat"];
export const ST = ["Beast", "Map", "BlightedMap", "BlightRavagedMap", "UniqueMap", "Invitation", "Wombgift", "Corpse"];
/** Farm categories: the ones every current tab and the market median use. */
export const CORE = [...EX, ...ST];

export const LABEL = { Currency: "Currency", Fragment: "Fragments", DivinationCard: "Div cards", Essence: "Essences", Fossil: "Fossils", Resonator: "Resonators", DeliriumOrb: "Delirium orbs", Oil: "Oils", Thread: "Threads", Artifact: "Artifacts", Omen: "Omens", Tattoo: "Tattoos", Runegraft: "Runegrafts", AllflameEmber: "Allflame embers", Astrolabe: "Astrolabes", EnshroudingCrystal: "Enshrouding crystals", Ducat: "Ducats", Beast: "Beasts", Map: "Maps", BlightedMap: "Blighted maps", BlightRavagedMap: "Blight-ravaged maps", UniqueMap: "Unique maps", Invitation: "Invitations", Wombgift: "Wombgifts", Corpse: "Corpses", SkillGem: "Skill gems", UniqueWeapon: "Unique weapons", UniqueArmour: "Unique armours", UniqueAccessory: "Unique accessories", UniqueJewel: "Unique jewels", UniqueFlask: "Unique flasks", UniqueRelic: "Unique relics", ClusterJewel: "Cluster jewels", BaseType: "Base types", ForbiddenJewel: "Forbidden jewels", ValdoMap: "Valdo maps", IncursionTemple: "Incursion temples" };

/** League start (ISO time) per poe.ninja slug, for the "Since league start" window. poe.ninja does not
 *  publish it; GGG's league list does (startAt of https://api.pathofexile.com/leagues?type=main).
 *  Without an entry the window covers everything on record (hourly history, else 7 days). */
export const LEAGUE_START = {
  covens: "2026-11-13T19:00:00Z",   // GGG league API, checked 2026-12-08
};

/* Drop lists are editorial assumptions. [category, name regex]. inputs: [category, name, qty] */
const F = (name, drops, extra = {}) => ({ name, drops, ...extra });
export const FARMS = [
  F("Harvest", [["Currency", /Crystallised Lifeforce/]], { note: "Lifeforce." }),
  F("Essence", [["Essence", /./]], { inputs: [["Currency", "Vaal Orb", 1]], note: "All essences. Entry shows one Vaal Orb used to corrupt." }),
  F("Bestiary", [["Beast", /./]], { inputs: [["Thread", "Bestiary Thread", 1]] }),
  F("Delirium", [["DeliriumOrb", /./], ["Fragment", /Simulacrum/]]),
  F("Legion", [["Fragment", /^Timeless .*(Emblem|Splinter)/]], { inputs: [["Thread", "Legion Thread", 1]] }),
  F("Breach", [["Currency", /Catalyst|Flesh of Xesht/], ["Wombgift", /./], ["Fragment", /Hivebrain Gland/]], { inputs: [["Thread", "Breach Thread", 1]] }),
  F("Ritual", [["Omen", /./], ["Fragment", /Ritual Vessel|Ritual Splinter|Audience With The King/]], { inputs: [["Thread", "Ritual Thread", 1]] }),
  F("Expedition", [["Artifact", /./]], { inputs: [["Thread", "Expedition Thread", 1]], note: "Only artifacts are priced; logbooks are not." }),
  F("Delve", [["Fossil", /./], ["Resonator", /./]]),
  F("Blight", [["Oil", /./], ["BlightedMap", /Tier 1[4-6]/], ["BlightRavagedMap", /./]], { inputs: [["Thread", "Blight Thread", 1]] }),
  F("Betrayal", [["Currency", /Veiled/], ["Fragment", /Syndicate Medallion/]], { inputs: [["Thread", "Betrayal Thread", 1]] }),
  F("Thread farming", [["Thread", /./]], { note: "Selling the threads themselves." }),
  F("Stacked decks", [["Currency", /^Stacked Deck$/]], { note: "Selling decks unopened." }),
  F("Divination cards", [["DivinationCard", /./]], { note: "Card market as a whole, weighted by trade." }),
  F("Eldritch altars", [["Currency", /Eldritch|Ember$|Ichor$/], ["Invitation", /./]]),
  F("Guardian and conqueror fragments", [["Fragment", /Fragment of (the |Constriction|Emptiness|Enslavement|Eradication|Purification|Knowledge|Shape|Terror)|Crest/]]),
  F("Pinnacle boss fragments", [["Fragment", /^(Awakening|Reality|Devouring|Blazing|Cosmic|Decaying|Synthesising|Reverent|Lonely|Traumatic) Fragment|Maven's Writ/]]),
  F("Memories and echoes", [["Fragment", /^(Echo|Memory) of/]]),
  F("Goddess offerings", [["Fragment", /Goddess|Divine Vessel/]]),
  F("Covens bosses", [["Fragment", /Cursed Poppet/]], { note: "Cursed Poppet drops from empowered pinnacle bosses (Maxroll). Viscera and the Queen's crown are not priced here." }),
  F("Corpses", [["Corpse", /./]], { note: "Corpse market." }),
  F("Tattoos", [["Tattoo", /./]], { note: "Market only." }),
  F("Runegrafts", [["Runegraft", /./]], { note: "Market only." }),
  F("Allflame embers", [["AllflameEmber", /./]], { note: "Market only." }),
  F("Astrolabes", [["Astrolabe", /./]], { note: "Market only." }),
  F("Enshrouding crystals and ducats", [["EnshroudingCrystal", /./], ["Ducat", /./]], { note: "Market only." }),
  F("Maps", [["Map", /Temple|Nightmare|Tier 16|Guardian/], ["UniqueMap", /./]]),
  F("Chisels and rare currency", [["Currency", /Maven's Chisel|Fracturing|Orb of Dominance|Awakener|Tailoring|Tempering Orb|Reflecting Mist|Soul Core/]]),
];

/* ======================= Path of Exile 2 (exalted) ======================= */
// poe.ninja's PoE2 type names, read from its economy pages' requests (2026-12-09), re-checked on 1.0 (2026-12-12).
// Forgemarks (1.0 league reforging materials) answers on the API but was not in poe.ninja's menu yet. Waystones
// are not on poe.ninja for PoE2. Re-check at every major patch: types get renamed or added.
export const EX2 = ["Currency", "Fragments", "Abyss", "UncutGems", "LineageSupportGems", "Essences", "SoulCores", "Idols", "Runes", "Ritual", "Expedition", "Delirium", "Breach", "Verisium", "Forgemarks"];
export const ST2 = ["PrecursorTablets", "UniqueTablets"];
export const CORE2 = [...EX2, ...ST2];
export const LABEL2 = { Currency: "Currency", Fragments: "Fragments", Abyss: "Abyssal bones", UncutGems: "Uncut gems", LineageSupportGems: "Lineage gems", Essences: "Essences", SoulCores: "Soul cores", Idols: "Idols", Runes: "Runes", Ritual: "Omens", Expedition: "Expedition", Delirium: "Liquid emotions", Breach: "Catalysts", Verisium: "Verisium", Forgemarks: "Forgemarks", PrecursorTablets: "Precursor tablets", UniqueTablets: "Unique tablets", UniqueWeapons: "Unique weapons", UniqueArmours: "Unique armours", UniqueAccessories: "Unique accessories", UniqueJewels: "Unique jewels", UniqueFlasks: "Unique flasks" };
/** Fetched for the Bosses and Investments tabs only: just the rows they name are kept (latest.json "boss"). */
export const BOSS2 = ["UniqueWeapons", "UniqueArmours", "UniqueAccessories", "UniqueJewels", "UniqueFlasks"];
/** Launch time per poe.ninja slug (GGG's league API does not list PoE2 leagues; see CLAUDE.md). */
export const LEAGUE_START2 = {
  conquerorsofwraeclast: "2026-12-11T19:00:00Z",   // 1.0: launch time per GGG's FAQ as quoted by news sites; slug from poe.ninja
};
/* PoE2 drop lists, editorial (Dec 2026, revised for 1.0 on 2026-12-12). Each farm is mostly one poe.ninja group,
 * split by regex where a group mixes mechanics. Where poe.ninja's group and GGG's trade-site group differ, GGG's
 * wins (pathofexile.com/api/trade2/data/static, 2026-12-12): sagas, Emergent runes and Carved idols are Expedition;
 * omens and An Audience with the King are Ritual; soul cores and the Vaal orbs, infusers and Orbs of Sacrifice are
 * "Vaal". Tablets (poe2wiki "List of tablets", Fextralife "Temple Tablet"): Breach, Delirium, Expedition, Ritual and
 * Abyss tablets add that encounter to maps, Temple tablets add Vaal beacons. Forgemarks: 1.0 league reforging
 * materials from castle treasuries (pathofexile.gg and games.gg 1.0 reforging guides). Anything not sourced is
 * market-only, said in its note. */
const VAAL = /^Vaal (?!Orb$)|Orb of Sacrifice|Orb of Extraction|Architect's Orb|Crystallised Corruption|Core Destabiliser|Thesis$|Vaal Siphoner|Ancient Infuser/;
export const FARMS2 = [
  F("Breach", [["Breach", /./]], { inputs: [["PrecursorTablets", "Breach Tablet", 1]], note: "Catalysts, Breach splinters and Breachstones (poe.ninja's Breach group)." }),
  F("Delirium", [["Delirium", /./], ["Fragments", /^Simulacrum/]], { inputs: [["PrecursorTablets", "Delirium Tablet", 1]], note: "Liquid emotions plus Simulacrum and its splinters." }),
  F("Ritual", [["Ritual", /^Omen /], ["Fragments", /^An Audience with the King$/]], { inputs: [["PrecursorTablets", "Ritual Tablet", 1]], note: "Omens and An Audience with the King." }),
  F("Expedition", [["Expedition", /./], ["Ritual", /Saga$/], ["Runes", /^Emergent /], ["Idols", /^Carved /]], { inputs: [["PrecursorTablets", "Expedition Tablet", 1]], note: "Logbooks, fluxes, sagas, Emergent runes and Carved idols (GGG's Expedition group)." }),
  F("Abyss", [["Abyss", /./]], { inputs: [["PrecursorTablets", "Abyss Tablet", 1]], note: "Abyssal bones and gazes (poe.ninja's Abyss group)." }),
  F("Vaal temple", [["SoulCores", /./], ["Currency", VAAL]], { inputs: [["PrecursorTablets", "Temple Tablet", 1]], note: "Soul cores and Vaal currency (GGG's Vaal group). Temple tablets add Vaal beacons to maps." }),
  F("Castle treasuries (Forgemarks)", [["Forgemarks", /./]], { note: "1.0 league: irons, hides, golds and Bloodvials used to reforge. Guides disagree on whether Bloodvials come from castles or endgame bosses." }),
  F("Essences", [["Essences", /./]], { note: "All essences." }),
  F("Boss fragments", [["Fragments", /^(?!Simulacrum|An Audience with the King$)/]], { note: "Market only: every fragment except Simulacrum and the Audience (pinnacle and boss entry items, Reliquary Keys, Fates). Which boss each opens was not checked." }),
  F("Runes", [["Runes", /^(?!Emergent )/]], { note: "Market only." }),
  F("Uncut gems", [["UncutGems", /./]], { note: "Market only." }),
  F("Lineage gems", [["LineageSupportGems", /./]], { note: "Market only." }),
  F("Idols", [["Idols", /^(?!Carved )/]], { note: "Market only. GGG's trade site files most of them under Ritual; where they drop was not checked for 1.0." }),
  F("Verisium", [["Verisium", /./]], { note: "Market only: alloys, ores and crests of the Runes of Aldur (Remnant) mechanic, per patch 0.5 notes; not checked for 1.0." }),
  F("Unique tablets", [["UniqueTablets", /./]], { note: "Market only." }),
  F("Rare currency", [["Currency", /^(Perfect|Greater) |Mirror|Fracturing|Hinekora/]], { note: "Market only: the pricier orbs, any source (Vaal ones are under Vaal temple)." }),
];

/* ======================= Shared ======================= */
/** League poe.ninja's index-state offers for a game: PoE1 takes economyLeagues[0] as always. PoE2 lists
 *  Standard and Hardcore there between leagues, so it takes the first softcore, public, non-Standard,
 *  non-SSF league; null when there is none (between leagues). */
export function pickLeague(game, idx) {
  const list = idx?.economyLeagues || [];
  if (game === "poe1") return list[0] || null;
  return list.find(l => !l.hardcore && !l.isPrivate && !/^(standard|early access)$/i.test(l.name) && !/\b(SSF|Solo Self-Found|Hardcore|HC)\b/i.test(l.name) && !/^HC /i.test(l.name)) || null;
}

/** Everything per game. `th(div)` = liquidity and mover thresholds in base units (div = base per divine):
 *  PoE1 keeps its fixed chaos numbers; PoE2's are the same shares of a divine as PoE1's were at ~170c,
 *  so exalted inflation does not move them. */
export const GAMES = {
  poe1: {
    id: "poe1", label: "PoE1", name: "Path of Exile", api: "https://poe.ninja/poe1/api", root: "data/", unit: "c",
    EX, ST, CORE, LABEL, LEAGUE_START, FARMS,
    tabs: ["farms", "prices", "bossev", "flips", "invest"],
    th: () => ({ liquid: 200, listed: 10, market: 1, moverP: 2, moverV: 1000 }),
  },
  poe2: {
    id: "poe2", label: "PoE2", name: "Path of Exile 2", api: "https://poe.ninja/poe2/api", root: "data/poe2/", unit: "ex",
    EX: EX2, ST: ST2, CORE: CORE2, LABEL: LABEL2, LEAGUE_START: LEAGUE_START2, FARMS: FARMS2,
    tabs: ["farms", "prices", "bossev", "flips", "invest"],
    th: div => ({ liquid: 1.2 * div, listed: 10, market: .006 * div, moverP: .012 * div, moverV: 6 * div }),
  },
};
