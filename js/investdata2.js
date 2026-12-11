// PoE2 data for the Investments tab: past leagues and watched items. Read by the tab, scripts/fetch.mjs (uniques
// to keep hourly prices for, if any) and scripts/poe2-invest.mjs.
/** Past leagues poe.ninja still serves prices for, oldest first. Forbidden Rites was a 3-month event with its own
 *  economy, alongside Runes of Aldur. Add a league once it ends, then run scripts/poe2-history.mjs and poe2-invest.mjs. */
export const INVEST_LEAGUES2 = [
  { name: "Rise of the Abyssal", patch: "0.3", start: "2025-08-29" },   // prices from day 11 only
  { name: "Fate of the Vaal", patch: "0.4", start: "2025-12-12" },
  { name: "Runes of Aldur", patch: "0.5", start: "2026-05-29" },
  { name: "Forbidden Rites", patch: "0.5", start: "2026-09-04" },
];
/** Picked 2026-12-11 from `node scripts/poe2-invest.mjs --scan`: hold / early = rose against divines in every past
 *  league with prices, sell = fell in every one, over most of the buy and sell days tried. Same fields as WATCH in
 *  investdata.js. No uniques: only two past leagues still have theirs. */
export const WATCH2 = [
  { id: "mirror", n: "Mirror of Kalandra", role: "hold", live: "Currency|mirror", notes: ["Never priced in the first days, and too thin in Runes of Aldur to have history there."] },
  { id: "hinekoras-lock", n: "Hinekora's Lock", role: "hold", live: "Currency|hinekoras-lock" },
  { id: "architects-orb", n: "Architect's Orb", role: "hold", live: "Currency|architects-orb" },
  { id: "crystallised-corruption", n: "Crystallised Corruption", role: "hold", live: "Currency|crystallised-corruption" },
  { id: "ancient-infuser", n: "Ancient Infuser", role: "hold", live: "Currency|ancient-infuser" },
  { id: "perfect-chaos-orb", n: "Perfect Chaos Orb", role: "hold", live: "Currency|perfect-chaos-orb" },
  { id: "omen-of-whittling", n: "Omen of Whittling", role: "hold", live: "Ritual|omen-of-whittling" },
  { id: "omen-of-light", n: "Omen of Light", role: "hold", live: "Ritual|omen-of-light" },
  { id: "omen-of-chance", n: "Omen of Chance", role: "early", live: "Ritual|omen-of-chance" },
  { id: "omen-of-dextral-annulment", n: "Omen of Dextral Annulment", role: "hold", live: "Ritual|omen-of-dextral-annulment" },
  { id: "omen-of-sinistral-annulment", n: "Omen of Sinistral Annulment", role: "hold", live: "Ritual|omen-of-sinistral-annulment" },
  { id: "omen-of-dextral-erasure", n: "Omen of Dextral Erasure", role: "hold", live: "Ritual|omen-of-dextral-erasure" },
  { id: "omen-of-sinistral-erasure", n: "Omen of Sinistral Erasure", role: "hold", live: "Ritual|omen-of-sinistral-erasure" },
  { id: "uul-netols-embrace", n: "Uul-Netol's Embrace", role: "hold", live: "LineageSupportGems|uul-netols-embrace" },
  { id: "garukhans-resolve", n: "Garukhan's Resolve", role: "hold", live: "LineageSupportGems|garukhans-resolve" },
  { id: "tuls-stillness", n: "Tul's Stillness", role: "hold", live: "LineageSupportGems|tuls-stillness" },
  { id: "eshs-radiance", n: "Esh's Radiance", role: "hold", live: "LineageSupportGems|eshs-radiance" },
  { id: "uhtreds-augury", n: "Uhtred's Augury", role: "early", live: "LineageSupportGems|uhtreds-augury" },
  { id: "uhtreds-exodus", n: "Uhtred's Exodus", role: "hold", live: "LineageSupportGems|uhtreds-exodus" },
  { id: "khatals-rejuvenation", n: "Khatal's Rejuvenation", role: "hold", live: "LineageSupportGems|khatals-rejuvenation" },
  { id: "deadly-fate", n: "Deadly Fate", role: "hold", live: "Fragments|deadly-fate" },
  { id: "cowardly-fate", n: "Cowardly Fate", role: "hold", live: "Fragments|cowardly-fate" },
  { id: "victorious-fate", n: "Victorious Fate", role: "hold", live: "Fragments|victorious-fate" },
  { id: "the-arbiters-reliquary-key", n: "The Arbiter's Reliquary Key", role: "early", live: "Fragments|the-arbiters-reliquary-key", notes: ["A rare key: few change hands a day."] },
  { id: "uncut-spirit-gem-8", n: "Uncut Spirit Gem (Level 8)", role: "hold", live: "UncutGems|uncut-spirit-gem-8", notes: ["Low-level gems drop mostly while levelling, so supply dries up. Check 1.0 hasn't changed what it's used for."] },
  { id: "rigwalds-ferocity", n: "Rigwald's Ferocity", role: "early", live: "LineageSupportGems|rigwalds-ferocity" },
  { id: "ataluis-bloodletting", n: "Atalui's Bloodletting", role: "early", live: "LineageSupportGems|ataluis-bloodletting" },
  { id: "uhtreds-omen", n: "Uhtred's Omen", role: "early", live: "LineageSupportGems|uhtreds-omen" },
  { id: "xophs-pyre", n: "Xoph's Pyre", role: "early", live: "LineageSupportGems|xophs-pyre" },
  { id: "vaal-cultivation-orb", n: "Vaal Cultivation Orb", role: "early", live: "Currency|vaal-cultivation-orb" },
  { id: "ancient-rib", n: "Ancient Rib", role: "early", live: "Abyss|ancient-rib" },
  { id: "essence-of-horror", n: "Essence of Horror", role: "early", live: "Essences|essence-of-horror" },
  { id: "perfect-jewellers-orb", n: "Perfect Jeweller's Orb", role: "sell", live: "Currency|perfect-jewellers-orb" },
  { id: "brutus-brain", n: "Brutus' Brain", role: "sell", live: "LineageSupportGems|brutus-brain" },
  { id: "farruls-rune-of-the-chase", n: "Farrul's Rune of the Chase", role: "sell", live: "Runes|farruls-rune-of-the-chase" },
  { id: "hedgewitch-assandras-rune-of-wisdom", n: "Hedgewitch Assandra's Rune of Wisdom", role: "sell", live: "Runes|hedgewitch-assandras-rune-of-wisdom" },
  { id: "countess-seskes-rune-of-archery", n: "Countess Seske's Rune of Archery", role: "sell", live: "Runes|countess-seskes-rune-of-archery" },
];
