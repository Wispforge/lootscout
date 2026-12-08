# Investments tab: research notes

Phase 0 (facts about the dumps) and Phase 1 (candidate scan, proposed watch list), both 2026-12-08.
Decisions so far: leagues from Kalandra (3.19) on, returns in divines; Settlers kept at full length;
categories missing from a dump are scanned where present.

## Phase 0: facts about poe.ninja's league dumps

Dumps checked: Abyss (2017, 3.1), Kalandra (2022, 3.19), Ancestors (2026 event), Allflame (2026, 3.29). Cached in
`.cache/dumps/` (git-ignored).

### The list and the "duplicates"

- The page https://poe.ninja/poe1/data draws its list from `GET https://poe.ninja/poe1/api/data/dumps`:
  `[{leagueName, minDate, maxDate, zipName}]`, oldest first. A zip is `GET /poe1/api/data/dumps/dump?name=<leagueName>`.
- Names listed twice or three times are **the same entry repeated, same zip, same dates**: one per main league
  inside the zip. Allflame ×2 = Allflame + Hardcore Allflame. Ancestors ×3 = Ancestors, Hardcore Ancestors,
  Ruthless Ancestors (plus HC R Ancestors). Phrecia ×3 and Phrecia 2.0 ×3 are the same pattern (not opened).
- **Events**: Phrecia (2025-02-20 → 04-23), Phrecia 2.0 (2026-01-29 → 02-19) and Ancestors (2026-06-25 → 07-16)
  ran alongside a main league. Ancestors is 22 days and its thin items are junk (Mirror priced on 5 days,
  Mirror Shard at 5c). Exclude events.
- **Ruthless**: separate zips from Sanctum (2022-12) to Settlers (2024); inside the main zip from then on. Exclude.
- Allflame's zip also holds ~95 private leagues (`<name> (PL12345)`), almost all header-only files, and no Standard.
- **Settlers ran 2024-07-26 → 2025-06-09 (10.5 months)**, about three times a normal league.

### Columns

```
currency: League;Date;Get;Pay;Value;Confidence
items:    League;Date;Id;Type;Name;BaseType;Variant;Links;Value;Confidence
```

- One line per item per day. `Value` is in chaos. `Confidence` is High / Medium / Low.
- **No volume and no listing count anywhere**, in any era. Liquidity from history can only come from Confidence.
- Currency lines go both ways (`Get X; Pay Chaos Orb` and `Get Chaos Orb; Pay X`): use `Pay = Chaos Orb`.
- Day 0 = `minDate` (launch day, partial: leagues start ~19–20 UTC).

### Which categories exist

| | Abyss 2017 | Kalandra 2022 | Ancestors / Allflame 2026 |
|---|---|---|---|
| Currency file | 61 items (currency + fragments) | 194 | 166 / 182 (currency + fragments) |
| Divination cards, essences, fossils, oils, scarabs, delirium orbs, resonators, artifacts | in items file | in items file | **missing** |
| Invitations | none | Incandescent, Polaric, Screaming, Writhing + 7 Maven's Invitations | the 4 only |
| Headhunter | yes | yes | yes |
| Mageblood | no (later item) | one row | **split by variant** "2 Flasks" … "5 Flasks" |
| Mirror of Kalandra / Divine / Exalted | yes | yes | yes |
| Mirror Shard | no | yes | yes |
| Hinekora's Lock, Fracturing Orb, Awakener's Orb | no | – | yes |

**Corrected in Phase 1:** the exchange-only categories are in every dump up to Mirage (3.28) and missing only
from Allflame (3.29), not from 3.25 as guessed. So divination cards etc. have 10 of 11 leagues.

### Top currency by era

- Abyss: Exalted Orb 26 → 99c was the top currency; Divine Orb 4 → 16c.
- Kalandra (3.19): already the Divine era. Exalted 12–20c, Divine 95 → 200c.
- Allflame: Divine 76 → 418c, Exalted 3 → 6c. Chaos loses most of its value over a league.

So "before 3.19" means Essence … Sentinel (2016–2022).

### Confidence of the thin items

Mirror of Kalandra days rated High: Abyss 77 of 79, Kalandra 90 of 102, **Allflame 18 of 103** (44 Medium, 41 Low).
Recent mirrors are thinly priced.

### Two examples (approximate, daily rows)

- Mirror of Kalandra, Allflame: ~180 div (day 1, Low confidence) → ~1,540 div at the end.
- Headhunter, Allflame: 7,082c (85 div) → 9,589c (23 div). **+35% in chaos, −73% in divines.**

### Sizes

Zips: Abyss 5.3 MB, Ancestors 5.7 MB, Allflame 20 MB, Kalandra 47 MB. Unpacked, a recent softcore items CSV is
~250 MB (Kalandra 248 MB, Allflame 253 MB). Every softcore challenge league since Essence is a one-off download
of roughly 0.5–1 GB in total (estimate), kept in `.cache/` and never committed.

### This league (Covens)

- Start: **2026-11-13 19:00 UTC**, from GGG's league list (`https://api.pathofexile.com/leagues?type=main`, `startAt`).
  Set in `LEAGUE_START.covens`. 2026-12-08 is league day 24–25.
- poe.ninja's API docs (https://poe.ninja/docs/api) document only the overviews: economy leagues, exchange
  overview, stash item overview, stash currency overview. **No history endpoint is documented**, so Covens
  history is our own hourly snapshots (from 2026-12-01, day ~17) plus the 7-day sparkline (back to ~day 10).
  Days 0–10 of Covens are not available to us. Covens' own dump should appear after the league ends.
- Side notes from the docs: the documented league list is `/poe1/api/economy/leagues` (`fetch.mjs` uses
  `/data/index-state`, which is not documented); they ask for a User-Agent with the app and a contact; stash
  item lines have `count` (observations) as well as `listingCount`.

### Licence

CC BY-SA 3.0 (the dumps page links https://creativecommons.org/licenses/by-sa/3.0/; checked 2026-12-08).

## Phase 1: the candidate scan

Scripts: `scripts/dumps.mjs` (downloads and reduces the dumps, writes `data/invest/`) and
`scripts/invest-scan.mjs` (this scan; research only, not run by CI). Full output: `.cache/invest/scan.json`
(not committed; rerun the two scripts to get it back).

### Method (rules fixed before looking at results)

- **Price on a day** = median of that day and the two either side, using High/Medium-confidence prices
  only; with none in the window the day doesn't count. Each price is also divided by that day's Divine
  Orb price, so every return is "compared with holding divines".
- **A trade** = buy on day B, sell on day S of one league. An item counts in a league only if it was worth
  ≥ 0.1 div on the buy day and ≥ 60% of the days between had a High/Medium price.
- **Buy/sell pairs**: 7 → 60 (the main one: buy in week 2, sell mid-league), 3 → 30, 25 → 60, 25 → 90
  (25 = today in Covens), 14 → 90.
- **Rule**: an item is "reliable" if, in at least 5 of the 7 older leagues (Kalandra … Settlers), it went
  up in divines in ≥ 80% of them with a median rise of ≥ +20%.
- **Test**: apply the rule picked on the 7 older leagues to the 4 newest (Mercenaries, Keepers, Mirage,
  Allflame), which it never saw, and compare with every item that passes the same floors there.
- **Added after the first run (disclosed):** a bad-price filter (a day over 4× above or below the median of
  the surrounding week, in divines, is dropped). The first run showed Allflame's Mirror at ~1,000c on days
  58–62, rated Medium. The filter changed the watched items' worst cases (Mirror's −99% was this bug);
  the train/test numbers below moved by at most 4 points.

### Does "reliable in the past" carry over? Yes, clearly, but less each league

Items the rule picked on the 7 older leagues, traded in the 4 newer ones, against all items there
(share that rose in divines, median return in divines):

| Buy → sell | rule picks | picked items, newest 4 leagues | all items, newest 4 leagues |
|---|---|---|---|
| 7 → 60 | 240 of 1,314 | 74% up, median +61% | 38% up, median −23% |
| 3 → 30 | 131 of 1,092 | 77% up, +95% | 27% up, −47% |
| 25 → 60 | 285 of 1,219 | 73% up, +34% | 54% up, +5% |
| 25 → 90 | 468 of 1,111 | 71% up, +39% | 54% up, +7% |
| 14 → 90 | 412 of 1,180 | 69% up, +45% | 51% up, +2% |

The edge held in every one of the 4 test leagues for every pair. It is shrinking: for 7 → 60 the picked
items rose 89% of the time in Mercenaries, 77% Keepers, 64% Mirage, 61% Allflame (median +149%, +47%,
+42%, +18%). Possible reasons: more players invest the same way, or the newest leagues inflated divines
(chaos per divine on day 7 → 60: Mirage 176 → 375, Allflame 123 → 204; most earlier leagues barely moved).

Over all 11 leagues, the same rule (7+ leagues, 80%+ up, median +20%+) passes 210 items for 7 → 60 and 364
for 25 → 90. Two thirds are skill gems (mostly 21/20 corrupted and Awakened gems), then uniques, base types,
currency and cards. Most are cheap (under 1 div) and niche.

### The proposed basket rose in every league, but by less lately

The 16 items marked "core" below, equal weight, median return in divines per league, buy 25 → sell 90:
Kalandra +216%, Sanctum +118%, Crucible +170%, Ancestor +104%, Affliction +183%, Necropolis +121%,
Settlers +76%, Mercenaries +166%, **Keepers +37%, Mirage +89%, Allflame +62%**. They move together
(late-league wealth chasing a few top items), so splitting a budget across them spreads the risk of one
item being fixed or thin, but not the risk of a bad league. The planner must say so.

### The watched items (in divines unless marked)

"Usual peak day" = median over leagues of the day with the highest price (from day 3). "Up" = share of
leagues where it rose in divines. Leagues with too few good prices are left out (the count says how many
are left).

| Item | usual peak day | buy 25 → sell 90: leagues, up, median, worst (div) | in chaos | buy 7 → sell 60: up, median, worst |
|---|---|---|---|---|
| Mirror of Kalandra | 108 | 11, +100%, +89%, +40% | +97% | +100%, +231%, +126% |
| Mirror Shard | 99 | 9, +100%, +106%, +54% | +90% | +100%, +192%, +76% |
| Hinekora's Lock | 118 | 6, +100%, +249%, +122% | +168% | +100%, +419%, +261% |
| Fracturing Orb | 106 | 10, +70%, +26%, -63% | +5% | +60%, +42%, -72% |
| Awakener's Orb | 43 | 10, +80%, +68%, -39% | +56% | +64%, +49%, -60% |
| Tainted Divine Teardrop | 95 | 8, +100%, +175%, +50% | +114% | +100%, +446%, +135% |
| Tailoring Orb | 106 | 10, +100%, +145%, +25% | +147% | +100%, +430%, +77% |
| Tempering Orb | 85 | 10, +100%, +100%, +3% | +89% | +100%, +257%, +23% |
| Sacred Crystallised Lifeforce | 91 | 10, +100%, +214%, +6% | +247% | +100%, +193%, +18% |
| Gift to the Goddess | 64 | 10, +40%, -8%, -42% | -1% | +100%, +212%, +9% |
| Sacred Blossom | 98 | 9, +89%, +170%, +0% | +144% | +100%, +234%, +19% |
| Incandescent Invitation | 38 | 11, +27%, -16%, -78% | -12% | +91%, +109%, -25% |
| Screaming Invitation | 47 | 11, +55%, +24%, -74% | +4% | +91%, +57%, -24% |
| Polaric Invitation | 18 | 0 (too cheap or thin after day 25) | – | 0 of 3 up, −86%, −88% |
| Writhing Invitation | 84 | 0 (never passes the floors) | – | – |
| House of Mirrors | 112 | 9, +100%, +94%, +32% | +99% | +100%, +209%, +52% |
| Unrequited Love | 110 | 9, +100%, +148%, +58% | +114% | +100%, +213%, +142% |
| The Immortal | 110 | 9, +100%, +124%, +37% | +130% | +100%, +230%, +67% |
| Mageblood (4 flasks) | 28 | 11, +18%, -24%, -59% | -20% | +36%, -6%, -54% |
| Headhunter | 8 | 11, +9%, -35%, -82% | -35% | +18%, -87%, -97% |
| Original Sin | 112 | 9, +67%, +76%, -46% | +86% | +100%, +290%, +24% |
| Voices (1 passive) | 112 | 10, +100%, +146%, +79% | +182% | +100%, +248%, +161% |
| Awakened Enlighten Support (level 1) | 101 | 7, +100%, +141%, +62% | +149% | +100%, +320%, +200% |
| Awakened Empower Support (level 1) | 108 | 8, +100%, +133%, +5% | +142% | +100%, +247%, +193% |
| Awakened Enhance Support (level 1) | 86 | 8, +100%, +280%, +74% | +253% | +100%, +421%, +134% |

### Proposed watch list

**Core (buy around now, sell late):** Mirror of Kalandra, Mirror Shard, Hinekora's Lock, Tainted Divine
Teardrop, Tailoring Orb, Tempering Orb, Sacred Crystallised Lifeforce, Sacred Blossom, House of Mirrors,
Unrequited Love, The Immortal, Voices (1 passive), Awakened Enlighten, Empower and Enhance (level 1),
Original Sin. Every one rose in divines in ≥ 89% of its leagues for 25 → 90 except Original Sin (67%, kept
for the chaos-rich budget; drop it if you prefer). Peaks come late (day 85–118), so "sell day" defaults
late.

**Early only (buy in the first days, sell by ~day 40):** Incandescent Invitation (3 → 30: up in 11 of 11,
median +229%; bought on day 25 it rose in only 3 of 11), Screaming Invitation, Gift to the Goddess. Shown
with a "too late this league" note after their usual peak.

**Sell early, don't hold (a new idea for the page):** Headhunter (peaks day 8, then median −35% in divines
from day 25) and Mageblood (peaks day 28, −24%). Useful the other way round: if you drop or own one,
history says sell soon.

**Drop:** Polaric and Writhing Invitation (too cheap or thin, no usable trades), Fracturing Orb (up in 7
of 10, worst −63%) and Awakener's Orb (8 of 10, worst −39%): coin flips, not investments. They stay on
the Prices tab.

**Also passed the scan, not proposed (your call):** Seven Years Bad Luck (card; 25 → 90 up in 9 of 9,
+115%), Emperor's Might / Mastery / Cunning (unique jewels), Stranglegasp, Replica Bated Breath, Tainted
Oil, Exceptional Eldritch Ichor, the Flawless Breachstones. Reasons to leave them out: mostly under 2 div,
thinly traded (no volume history to say how much the market can take) and tied to whichever builds are
popular in a league. The 132 skill gems are left out for the same reason, plus they are made by crafting.

### Liquidity today (Covens, from our hourly data; the dumps have no volume)

Chaos traded in the last 24 h on poe.ninja's currency exchange: Mirror 27.9M c (~79 mirrors), Hinekora's
Lock 4.9M c, House of Mirrors 18.2M c, Unrequited Love 4.4M c, Mirror Shard 1.9M c, The Immortal 0.86M c,
Tailoring 0.29M c, Tempering 0.22M c, Tainted Divine Teardrop 54k c, Sacred Lifeforce 12k c, Sacred Blossom
8k c. Invitations, uniques and gems are stash listings (Incandescent 4,866 listed; Voices 58; Awakened
Enlighten level 1: 22). Uniques and gems are in `data/extra.json` (one price a day in history, not hourly):
the tab can show their history band but its "today" point will be up to a day old.

### Limits

- poe.ninja prices are asking prices; the cheapest few listings, not sales. Thin items (Mirror, Voices,
  Awakened gems) can be price-fixed; Allflame's Mirror had only 18 of 103 days rated High.
- The watched items were chosen on all 11 leagues, so their own numbers above are in-sample and flatter
  them. The honest evidence is the train/test table.
- Peak days for the newest leagues cut off where the dump ends (dumps end when the next league starts).
- No dumps for days 0–10 of Covens; Covens history starts 2026-12-01 (day 17) plus the 7-day sparkline.

### Sizes and cost

- One-off downloads: 11 zips, 549 MB, in `.cache/dumps/` (git-ignored). Reduced cache: 175 MB in
  `.cache/invest/`. Re-running reads only the cache (seconds); `--rebuild` re-parses the zips (several minutes).
- Committed: `data/invest/history.json` 232 KB (78 KB gzipped, which is what a visitor downloads, once),
  `data/invest/leagues.json` 1 KB. Grows by ~20 KB per new league.
- No CI change: dumps change once per league, so the script runs by hand (add the league to
  `INVEST_LEAGUES`, run `node scripts/dumps.mjs`, commit).

### Licence (CC BY-SA)

- `data/invest/README.md` (next to the data, deployed with it): source, licence, what was changed.
- Footer line on every page from Phase 5: "Past-league prices: poe.ninja data dumps, CC BY-SA".
  The licence covers only `data/invest/*`; the hourly prices are not derived from the dumps.
- The Investments tab itself repeats the credit under its charts.

## Phase 2: the model and the backtest (2026-12-08)

Approved watch list: the proposal as is (see `WATCH` in `js/investdata.js`): 16 "hold" items, 3 "early"
items, 2 "sell" items; Polaric and Writhing Invitation, Fracturing and Awakener's Orb dropped.

### The model (`js/invest.js`, tests in `test/invest.test.mjs`, run `node --test`: 15 pass)

- **League day**: day 0 = the launch date in UTC (Covens: 2026-11-13, so 2026-12-08 is day 25).
- **Price on a day**: median of that day ± 2 days, High/Medium-rated prices only, in divines (and chaos).
- **Trade** (buy day → sell day, one league): return in divines and in chaos; skipped if under 0.1 div,
  or under 60% of the days in between have a good price.
- **Per item**: leagues, share that rose, median, worst, best, and the **bad-league return** (the lower
  quartile: "in 3 of 4 past leagues it did at least this well"), usual peak day.
- **Band** (for the chart): per league day, lowest / median / highest over the leagues, either in divines
  ("abs") or relative to the price on a chosen day ("rel", compares the shape, not the level).
- **Standing**: today's price against past leagues on the same day (median, share that were cheaper),
  and the rise so far against the usual rise by this day.
- **Planner**, in plain words, one rule per skip reason:
  1. needs 5+ past leagues ("few"),
  2. must beat holding divines even in a bad league: bad-league return > 0 ("weak"),
  3. the market must take at least one: at most 5% of a day's traded volume (exchange items) or 10% of
     current listings (stash items) ("thin"),
  4. **new**: must cost less than its highest sell-day price in the last 4 leagues ("high": already
     dearer than it got lately by the day you'd sell),
  5. one unit must fit in 40% of the budget ("dear").
  Then the best 5 by bad-league return are bought one whole unit at a time, topping up whichever has the
  least spent, each up to its cap and 40%. When all five are full and budget is left, the next item joins
  ("more" = not needed). What's left stays in divines (0%).
- **Backtest**: for each of the last 8 leagues, plan using only the leagues before it, buy at that league's
  buy-day prices, sell at its sell-day prices. The dumps have no volume, so **this league's caps stand in
  for every past league**. A sell price missing on the day comes from the surrounding week (High/Medium
  only); with none, the item counts as sold at what it cost.

Changes made while backtesting (each found by looking at results, so disclosed):
- Using Low-rated prices for missing sell prices was tried and dropped: thin items with doubtful late
  prices lifted the honesty check's median from +248% to +396%.
- The "next item joins" step was added when 2,000 div left 890 unspent; it also produced the only losing
  league (below).
- The ceiling rule was added after seeing Covens' prices (next section). It changes the past backtest
  very little (it rarely triggered before Covens).

### Backtest results (approved list, this league's caps, ceiling rule on)

In divines; "up" = leagues that beat holding divines. Each of the 8 leagues is planned with only the
leagues before it (3 to 10 of them).

| Budget | Buy → sell | median | worst | up | median in chaos |
|---|---|---|---|---|---|
| 50 div | 25 → 90 | +141% | **−7%** (Keepers) | 7 of 8 | +108% |
| 300 div | 25 → 90 | +141% | +32% | 8 of 8 | +118% |
| 2,000 div | 25 → 90 | +114% | +24% | 8 of 8 | +126% |
| 300 div | 25 → 60 | +96% | +50% | 8 of 8 | +103% |
| 300 div | 7 → 60 | +368% | +185% | 8 of 8 | +426% |
| 300 div | 3 → 30 | +217% | +110% | 8 of 8 | +355% |

300 div, 25 → 90, per league: Ancestor +106%, Affliction +227%, Necropolis +208%, Settlers +139%,
Mercenaries +144%, **Keepers +47%**, Mirage +198%, **Allflame +32%**.

- **The one loss**: 50 div in Keepers, −7%. The top items were capped, so the planner spilled into 31
  Screaming Invitations, which fell 58% from day 25 to day 90 there; the Tainted Divine Teardrop had no
  sell price and counts at 0%. With a hard stop at 5 items instead, the worst was +11% (median +125%).
- **The caps bind**: Tainted Divine Teardrop's cap is 1 unit, Sacred Lifeforce 10, Tailoring 8. With 2,000
  div the planner can't place it all in some leagues (Allflame: 1,483 spent), so the big budget earns
  less per divine.
- **Without caps** (300 div, 25 → 90): median +151%, worst +24%: caps cost little at this size.

**Why these numbers flatter the page**: the watch list was picked knowing all 11 leagues. The honesty
check below doesn't know the later leagues.

### Honesty check: the same planner, choosing from every item worth ≥ 1 div (51,095 items)

Earlier leagues only, no caps (there is no volume for most items), so the quantities are fantasy (it
"buys" 12,005 Maraketh Bows); what matters is whether picking by history works at all.

| Budget | Buy → sell | median | worst | up |
|---|---|---|---|---|
| 300 div | 25 → 90 | +248% | +12% | 8 of 8 |
| 300 div | 7 → 60 | +798% | +177% | 8 of 8 |

Per league, 25 → 90: Ancestor +208%, Affliction +423%, Necropolis +344%, Settlers +287%, Mercenaries
+377%, Keepers +189%, **Mirage +41%, Allflame +12%**. It works, and the last two leagues are the weakest
again: the same decline as in Phase 1.

### This league, day 25 (prices of 2026-12-08 17:04 UTC)

Covens is **far above every past league on the same day**, even the recent ones (levels drift up league
after league: Mirror on day 25 was 212 div in Kalandra, 762 in Allflame):

| Item | now (div) | usual day 25 (11 leagues) | Allflame day 25 | highest day-90 price, any league |
|---|---|---|---|---|
| Mirror of Kalandra | 1,452 | 596 | 762 | 1,505 |
| Hinekora's Lock | 290 | 67 | 141 | 256 |
| Tailoring Orb | 6.7 | 1.0 | 1.0 | 6.0 |
| Tempering Orb | 6.8 | 1.0 | 1.0 | 8.0 |
| House of Mirrors | 198 | 79 | – | 338 |
| Sacred Crystallised Lifeforce | 0.25 | 0.45 | 0.25 | 5.2 |

Several are already at or above the price they usually reach by day 90. Tailoring and Tempering at 6–7
times their usual level suggests something in 3.30 changed them (unverified: check the patch notes).
A model that only looks at percentage moves would still say "buy"; the ceiling rule is what stops that.

The planner today (sell day 90), for the record:
- **50 div**: 1 Tainted Divine Teardrop, 1 The Immortal, 10 Sacred Lifeforce, 8 Sacred Blossom; 18.7 div
  stays in divines (caps). Skipped as already too high: Hinekora's Lock, Tailoring, Tempering, House of
  Mirrors.
- **300 div**: adds 3 Awakened Enhance, 1 Awakened Enlighten, 3 The Immortal, 1 Unrequited Love.
- **2,000 div**: adds 5 Mirror Shards (74.9 div, just under the 76.1 ceiling), 5 Awakened Empower, 8
  Unrequited Love; 257 div left.
- Gem and unique prices here come from `data/extra.json` of 2026-12-01 (local copy, a week old).

### Not verified

- The 5% / 10% market-size caps are my assumption, not measured; nothing in the data says how much a
  purchase moves a price.
- Using this league's caps for past leagues assumes market sizes were similar.
- Asking prices, not sales, throughout.
- Why Tailoring and Tempering Orbs are 6–7× their usual level in Covens.
