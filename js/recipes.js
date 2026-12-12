// PoE2 recipes for the Flips tab: what combines into what. Pure (no DOM, no state), so tests can import it.
// Source: PoE2DB's game-data pages (Reforging Bench "Forge recipe" table, and each shard's and splinter's own
// text), read 2026-12-11 (Tempered runes dropped 2026-12-12: not in GGG's 1.0 trade data); the 1.0 patch notes rename the bench to Forgemaster's Bench and change no recipe here.
// Left out on purpose: reforges with a random result (soul cores, catalysts: the odds are not known), anything that
// needs an item we don't price (Aldur's Legacy + a unique, waystones), and Breach splinters (they make a Revelatory
// Wombgift, not a Breachstone). Perfect runes and essences cannot be reforged up to.
const RUNES = ["Desert", "Glacial", "Storm", "Iron", "Body", "Mind", "Rebirth", "Inspiration", "Stone", "Vision", "Robust", "Adept", "Resolve", "Ward", "Charging"];
const ESSENCES = ["the Body", "the Mind", "Enhancement", "Abrasion", "Flames", "Ice", "Electricity", "Ruin", "Battle", "Sorcery", "Haste", "the Infinite", "Seeking", "Insulation", "Thawing", "Grounding", "Alacrity", "Opulence", "Command"];
const EMOTIONS = ["Diluted Liquid Ire", "Diluted Liquid Guilt", "Diluted Liquid Greed", "Liquid Paranoia", "Liquid Envy", "Liquid Disgust", "Liquid Despair", "Concentrated Liquid Fear", "Concentrated Liquid Suffering", "Concentrated Liquid Isolation"];

/** 3 of each step → 1 of the next: [[[name, 3]], next]. */
const ladder = names => names.slice(0, -1).map((n, i) => [[[n, 3]], names[i + 1]]);
/** Section → recipes: [inputs [[name, how many]…], what it makes]. */
export const RECIPES2 = {
  rune: RUNES.flatMap(r => ladder([`Lesser ${r} Rune`, `${r} Rune`, `Greater ${r} Rune`])),
  essence: ESSENCES.flatMap(e => ladder([`Lesser Essence of ${e}`, `Essence of ${e}`, `Greater Essence of ${e}`])),
  emotion: ladder(EMOTIONS),
  combine: [
    [[["Simulacrum Splinter", 300]], "Simulacrum"],
    [[["Origin Spark", 1], ["Origin Cradle", 1]], "Origin Core"],
    [[["Chance Shard", 10]], "Orb of Chance"],
    [[["Regal Shard", 10]], "Regal Orb"],
    [[["Artificer's Shard", 10]], "Artificer's Orb"],
    [[["Transmutation Shard", 10]], "Orb of Transmutation"],
  ],
};
