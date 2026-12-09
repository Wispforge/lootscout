// Editorial data: categories, farm drop lists and boss entries.
// Changing a farm = editing FARMS below. See CLAUDE.md "Scoring rules".

export const EX = ["Currency", "Fragment", "DivinationCard", "Essence", "Fossil", "Resonator", "DeliriumOrb", "Oil", "Thread", "Artifact", "Omen", "Tattoo", "Runegraft", "AllflameEmber", "Astrolabe", "EnshroudingCrystal", "Ducat"];
export const ST = ["Beast", "Map", "BlightedMap", "BlightRavagedMap", "UniqueMap", "Invitation", "Wombgift", "Corpse"];
/** Farm categories: the ones every current tab and the market median use. */
export const CORE = [...EX, ...ST];
/** Icon file type: the deploy converts icons/*.png to WebP and changes this to "webp" (.github/workflows/fetch.yml). */
export const ICON_EXT = "png";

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
