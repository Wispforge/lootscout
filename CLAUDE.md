# LootScout

LootScout (formerly "Wraeclast Farm Ledger", renamed Dec 2026) is a static website that ranks Path of Exile 1 farming strategies by how the market value of their drops is moving. Prices come from poe.ninja, pulled hourly by a GitHub Action that commits JSON into this repo and deploys the site to GitHub Pages.

## Game context

- PoE1, **softcore trade**. Current league: **Covens** (patch 3.30). Scarabs were removed this league; **Threads** were added (e.g. "Bestiary Thread", "Legion Thread" — they act as the mechanic's entry item, see `inputs` in `FARMS`).
- The league is auto-detected each run: `economyLeagues[0]` of poe.ninja's index-state. History is kept per league (by poe.ninja's `url` slug, e.g. `covens`), so a new league starts a fresh history folder automatically. If poe.ninja ever lists the HC or Standard league first, pin the league in `scripts/fetch.mjs`.
- Origin: this was a Claude artifact whose Refresh could only pull prices inside the Claude app. The site is a port of its logic; the look was redesigned in Dec 2026 ("Atlas Night", see Design below). The structure below is meant to make new tabs easy.

## Architecture

```
.github/workflows/fetch.yml   hourly (outside timer at :07, GitHub schedule :37 as backup) + manual + on push: fetch → commit data → build _site → deploy Pages
scripts/fetch.mjs             Node 20+ (CI uses 24), no deps. Pulls poe.ninja, writes data/ and icons/
scripts/rollup.mjs            deploy only: one file per quick window (24h/3d/7d/league) with the snapshots it needs
scripts/webp.mjs              deploy only: icons/*.png → WebP (sharp, cached in .cache/webp)
404.html                      not-found page (absolute links via __SITE__, since it is served at any missing path)
index.html                    shell: bar, toolbar (window, chips, Options), #guide, #view, footer; favicon + link-preview (og:/twitter:) tags
fonts/                        IBM Plex Sans + Alegreya, latin + latin-ext woff2 (OFL, fonts/OFL.txt). No Google Fonts request
favicon.svg, og.jpg           tab icon; 1200×630 link-preview card (~75 KB), rendered from scripts/og.html with headless Chrome, saved as JPEG (command in that file)
css/style.css                 all styles (dark only; tokens on :root); starts with the @font-face rules for fonts/
js/app.js                     entry: loads data, stats bar, tab row, wires controls; TABS registry
js/state.js                   shared state {snap, index, window, tl, compare, unit (always "c"), sort, since, tab}
js/config.js                  categories, LABEL, LEAGUE_START, FARMS (editorial data)
js/bossdata.js                Bosses tab: entry items, drop lists and SOURCES (editorial; also imported by fetch.mjs)
js/timeline.js                WINDOWS, buildTimeline (grid + snapshot loading), priceSeries, volSeries, fmtH
js/metrics.js                 market median, adjusted units, changes, supply, basket, sinceChange
js/detail.js                  detail panel (item / farm) with the interactive chart: openItem, openFarm, refreshDetail, setDock
js/ui.js                      $, esc, pct, num, price, rarity, itemName, itemLink, icon, ago, spark, supplyPct, tightTag, initTooltips, itemRows
js/data.js                    loadLatest, loadExtra, loadIndex, loadSnapshot, compareChoices
js/sort.js                    click-to-sort for every table and list (see "Sorting" below)
js/glossary.js                term explanations (GLOSS, SIGNALS), their tooltip (initGlossary) and the "How to read this" guide (renderGuide)
js/tabs/*.js                  one file per tab: farms, prices (wraps movers + items), bossev (Bosses), flips (recipes + gem flips), invest (Investments)
js/invest.js                  Investments model: league days, prices in divines, returns, band, planner, backtest (pure, no DOM)
js/investdata.js              Investments editorial data: INVEST_LEAGUES (past leagues used) and WATCH (watched items; also imported by fetch.mjs and dumps.mjs)
scripts/dumps.mjs             builds data/invest/ from poe.ninja's past-league dumps (run by hand when a league's dump appears)
scripts/investlib.mjs         dumps.mjs helpers: mergeKeys (renames/variant splits), cleanItem (spike filter)
scripts/invest-scan.mjs, invest-backtest.mjs   research only (candidate scan, backtests); findings in docs/INVESTMENTS-RESEARCH.md
test/invest.test.mjs          node --test for js/invest.js (made-up leagues)
mockups/invest/               the Phase 3 mockups A/B/C (A was built); not deployed
```

No build step: plain ES modules served as-is. Tests: `node --test test/`. Test locally with any static server from the repo root, e.g. `npx serve .` or `python -m http.server`, after running `node scripts/fetch.mjs` once (takes ~2–4 min).

### Adding a tab

Create `js/tabs/<name>.js`:

```js
export default {
  id: "gems", label: "Gems",
  render() { return "<p>html string</p>"; },   // reads state.snap, state.tl etc.
  mount(root) { /* optional: attach listeners after render */ },
};
```

and add it (id, label, `load: () => import(...)`) to `TABS` in `js/app.js`; tab modules load on first use. Series and changes always refer to the current window (`state.tl`); column headers use `state.tl.labels` (`short`, `mid`, `long`). Any element with `data-item="Category|id"` or `data-farm="Farm name"` opens the detail panel (delegated click in `app.js`); `itemLink(c, it)` makes one. Tabs needing gems/uniques/base types call `loadExtra()` from `js/data.js` (several MB; load lazily, then re-render).

## poe.ninja API

Base `https://poe.ninja/poe1/api`.

- `/data/index-state` → `economyLeagues[0].name` is the current league (`url` is its slug).
- Exchange: `/economy/exchange/current/overview?league=X&type=T` → `lines[]` (`id`, `primaryValue` = chaos, `volumePrimaryValue` = chaos traded, `sparkline.data` = 7 daily % changes vs 7 days ago) and `items[]` (`id`, `name`, `image` — relative path on `https://web.poecdn.com`). `core.rates.divine` is chaos→divine.
- Stash: `/economy/stash/current/item/overview?league=X&type=T` → `lines[]` (`name`, `chaosValue`, `listingCount`, `sparkLine.data`, `icon` absolute URL, `detailsId`, `variant`, `baseType`, gem `gemLevel`/`gemQuality`/`corrupted`, `links`).
- Exchange types: Currency, Fragment, DivinationCard, Essence, Fossil, Resonator, DeliriumOrb, Oil, Thread, Artifact, Omen, Tattoo, Runegraft, AllflameEmber, Astrolabe, EnshroudingCrystal, Ducat.
- Stash types (farm): Beast, Map, BlightedMap, BlightRavagedMap, UniqueMap, Invitation, Wombgift, Corpse.
- Stash types (later features): SkillGem, UniqueWeapon, UniqueArmour, UniqueAccessory, UniqueJewel, UniqueFlask, UniqueRelic, ClusterJewel, BaseType, ForbiddenJewel, ValdoMap, IncursionTemple. SkillGem (~4 MB raw) and BaseType are large: only the fields below are kept.

**Fetch politely**: one request at a time, ≥1.5 s apart, generic User-Agent (no personal info), retry with backoff (honours `Retry-After`), a failed category is logged and its previous values are reused — it never fails the run. Only a failed **Currency** aborts (nothing written), since divine price depends on it.

## Data layout

All paths relative to the site root; the frontend fetches them with relative URLs.

### `data/latest.json` (committed hourly) — farm categories

```json
{ "t": "ISO time of pull", "league": "Covens", "slug": "covens", "div": 171.5,
  "failed": ["Ducat"],            // categories that failed this pull (older values kept)
  "cats": { "Currency": [ { "id": "divine", "n": "Divine Orb", "p": 171.5, "v": 10966735,
                            "s": [-8.4, -12, ...], "i": "3fa2b1c09d4e" } ] } }
```

`"boss": { "UniqueWeapon": [ {id, n, p, v, s, i} ], "SkillGem": [...], "Viscera": [...] }` — the items `js/bossdata.js` names that are not in a farm category (divination cards never count: some share a unique's name). One row per name: uniques/gems at the unlinked, uncorrupted, lowest-level variant (`bossVariant`); Viscera (a stash type fetched only for this, mods are variants) at the median price of all variants, listings summed. These rows also go into every hourly snapshot (~5 KB), so the Bosses tab has hourly history for them.

**Unidentified prices**: items named in `UNID` (`js/bossdata.js`: Forbidden Flame/Flesh and the unique jewels) are sold unidentified, so poe.ninja's identified price is useless for them. `fetch.mjs` (`unidPrices`) asks the official trade site (`https://www.pathofexile.com/api/trade`, unofficial API, generic UA) for unidentified instant-buyout listings of name + base, cheapest first, and takes the median of the 3rd–10th cheapest, converted with poe.ninja currency rates. Searches go one at a time, 12 s apart (limit is 30 per 5 min), and honour Retry-After; a 403/429 stops the rest for that run. The row becomes `{id: "<id>-unid", p: unid chaos, v: trade listings, idp: identified price, unid: 1}`, with no sparkline, so its history starts fresh. If the trade site fails, the previous unid row is kept (`old: 1`, not written to the hourly snapshot); with none, the identified row stays. The UI shows a "unid" tag (`unidTag` in `js/ui.js`).

Item fields: `id` (exchange id, or stash `detailsId`), `n` name, `p` chaos price (4 significant digits), `v` = **chaos volume traded** for exchange categories / **listing count** for stash categories, `s` sparkline (7 daily % changes, omitted if empty), `i` icon file stem (`icons/<i>.png`, omitted until downloaded). Farm stash categories are merged by name, keeping the most-listed variant (as the original artifact did).

### `data/extra.json` (deployed, **not committed**; `.gitignore`d)

Same shape, for the later-feature categories. Variants are kept (not merged); items with < 3 listings are dropped. Extra fields: `var` variant, `base` baseType, `lk` links, `gl`/`gq`/`cor` gem level/quality/corrupted. Not committed because at ~25k items it would add gigabytes per year to git history; it is regenerated on every run and shipped in the Pages artifact.

### `data/history/<slug>/<YYYY-MM-DD>/<HH>.json` (committed)

```json
{ "t": "...", "league": "Covens", "div": 171.5, "p": { "Currency|divine": [171.5, 10966735], "Beast|craicic-croaker": [342, 797] } }
```

`p["<Category>|<id>"] = [chaos, volume-or-listings]` (same meaning as `v`). Farm categories only (~47 KB, ~14 KB gzipped): the site downloads these per time window, so keep them small. Categories that failed in a pull are left out of that snapshot rather than recording stale prices.

- `data/history/<slug>/<YYYY-MM-DD>/extra.json` — written at the 00 UTC run only: same shape, extra categories (daily history for them, to keep repo growth small). Not listed in `index.json`. (Before Dec 2026 these lived inside `00.json`; none had been written yet when this changed.)

- `data/history/<slug>/index.json` — `{league, slug, snapshots: ["2026-12-01/02", ...]}` sorted.
- `data/history/leagues.json` — `[{league, slug, first}]`.

### `icons/<sha1-12>.png` + `data/icons.json`

Icons are downloaded once into the repo (never hotlinked). `data/icons.json` maps source URL → file name. At most 600 new icons per run (env `ICON_LIMIT`), farm categories first, so the first few runs fill the backlog.

## Investments (js/tabs/invest.js, js/invest.js)

Built Dec 2026 (brief: docs/PROMPT-INVESTMENTS.md; research, scan and backtests: docs/INVESTMENTS-RESEARCH.md). Shows how watched items usually move through a league and plans a budget in divines from that. History, not a forecast.

- **Data**: `data/invest/history.json` (~206 KB, ~78 KB gzipped, committed) and `leagues.json`, built by `node scripts/dumps.mjs` from poe.ninja's raw dumps (`/poe1/api/data/dumps`, zip per league with semicolon CSVs, daily price + confidence, **no volume**). Zips cache in `.cache/dumps/` (~549 MB), reduced leagues in `.cache/invest/` (git-ignored); `--rebuild` re-parses. Leagues from Kalandra (3.19) on, softcore challenge only, Settlers at full length; Allflame's dump has no divination cards. Licence **CC BY-SA 3.0** (dumps page): credited in the tab, the footer and `data/invest/README.md`, and only `data/invest/*` is under it. When a league's dump appears, add it to `INVEST_LEAGUES` and re-run dumps.mjs.
- **Cleaning**: dump keys `Type|Name[|Variant]`; several keys per item are merged day by day (`mergeKeys`: Mageblood's variant split in Mirage); a day's price more than 4× off the median of the surrounding ±7 days (in divines, 4+ neighbours) is dropped (`cleanItem`: junk Mirror prices in Allflame).
- **League day**: day 0 = launch date (UTC) from `LEAGUE_START[slug]` in js/config.js (from GGG's `api.pathofexile.com/leagues?type=main`; poe.ninja doesn't publish it). Without it the tab shows a note.
- **Returns** are in divines (price ÷ that day's Divine price): 0% = as good as holding divines; chaos shown too. A day's price = median of High/Medium prices over ±2 days. A trade needs ≥0.1 div on the buy day and good prices on ≥60% of the held days. Stats over leagues: median, **bad league** = lower quartile, worst, rose in (n up of n).
- **Usual price / band**: from the **last 4 leagues** only (levels drift up league by league); percentage moves from all 11. Band = min / median / max price by day, needs 3+ leagues per day.
- **Planner** (`plan`): budget in div, buy today, sell day 60/90/120. Skips items with <5 leagues (few), bad-league ≤ 0 (weak), now ≥ the highest sell-day price of the last 4 leagues (high, the "ceiling"), one unit > 40% of the budget (dear), cap < 1 (thin), no price. Cap per item = 5% of daily chaos volume (exchange) or 10% of listings (stash). Ranks by bad-league return, buys whole units topping up the least-spent item, 5 items, spills over to the next when the top 5 are full.
- **Backtest** (`backtest`): walk-forward over the last 8 leagues, each using only earlier leagues, this league's caps standing in; a missing sell price falls back to ±7 days (High/Medium only).
- **Live prices**: the watched items' `live` keys. Currency/fragments/cards/invitations are in `latest.json` cats; the Awakened gems and the 4 watched uniques are in `latest.json` "boss" rows (fetch.mjs adds WATCH items from extra categories at their exact variant id, so they get hourly history too). If any is missing the tab falls back to `extra.json` once. This league's path in the drawer chart = the last hourly snapshot of each date (`loadSnapshot`, cached).
- **UI** (mockup A, "the ledger"): three groups as `.ilist` rows (hold / buy early only / sell early: Now, Against usual today tag, return for today → sell day (early: day 3 → 30), Bad league, Rose in, mini band); planner box on the right (budget `invest.budget`, sell day `invest.sell` in localStorage; on top below 1181 px); credit line. A row or planner line opens `openPanel("invest", id)`: sentence vs usual, band chart with this league, stats, league-by-league table, notes. The toolbar hides Look back and Options on this tab; the guide (?) shows Investments cards there. Glossary: vsdiv, usual, ceiling, badleague, rosein, band.
- Known limits: poe.ninja prices are asking prices; the edge has shrunk in recent leagues (Allflame weakest); Covens day-25 prices are far above past leagues, which the ceiling rule handles.

## Time windows (js/timeline.js)

- Picker: buttons for 24h / 3 days / 7 days / League start in the toolbar ("Look back"; default 7 days, farms ranked by the whole window, i.e. last 7 days); Options → "Other time range" has 6h, 12h, 24h, 48h, 3d, 80h, 7d, since league start, custom (3 h – 90 d), and a picked one shows as a fourth button. Saved in `localStorage` (`window`).
- **Horizons**: window `W` hours → `short = round(W/7)` (min 1), `mid = round(3W/7)`, `long = W`. 7 d gives the old 24h / 3d / 7d. Labels via `fmtH` (`10h`, `3d`, `80h`).
- **Grid**: points every `step = ceil(W/48)` hours (so ≤ ~50 points) plus the three horizons, oldest first, last = now (from `latest.json`). Each point uses the history snapshot for that hour (nearest within `step/2`, min ±1 h, to bridge a missed run). **Only those snapshots are downloaded** (6 at a time, cached).
- **Fallback**: a point with no snapshot, within 7 days, is read from poe.ninja's daily sparkline (`src: "spark"`), interpolated between days and scaled to the nearest real price (newer first). Older than 7 days with no snapshot: dropped (window clipped). The coverage line under the toolbar says which case applies; the detail chart shades and dashes the sparkline part. Sparkline points have no volume/listings.
- **Item series** (`priceSeries`): chaos price per grid point, gaps carried over; null unless ≥3 real points (or all of a shorter grid) and the first real one is in the oldest quarter of the window. `volSeries`: volume/listings per point, null where unknown.
- **Since league start**: from `LEAGUE_START[slug]` in `js/config.js` if set; poe.ninja does not publish it, so otherwise it covers everything on record (first snapshot, or 7 days of sparkline if that reaches further) and says so.
- Threshold scale `k = clamp(√(W/168), 0.2, 2)`: mover thresholds below are for a 7-day window and are multiplied by `k`.

## Scoring rules (js/metrics.js)

- **Series**: per item, the window grid above (sparkline-only data reproduces the old 8-point series for 7 d).
- **Liquid**: stash categories ≥ 10 listings; exchange categories ≥ 200c traded volume. Illiquid items are shown with a "thin" tag and get zero basket weight.
- **Market**: for each grid point, the median over all liquid farm-category items with price ≥ 1c of `s[i]/s[7]`. Shown only as a fact in Options ("Typical item in chaos", beside the Divine Orb's chaos move). **Every change on the site is the plain chaos price change** (`state.unit = "c"`), with the amount under item changes (`amt` in `js/ui.js`: "+36c", or divines from 1 div up). The Show changes option (vs the market / in divines / in chaos) was removed in Dec 2026: dividing every series by the same market or divine series shifts all numbers by the same factor, so it never changed a ranking, and two of three choices confused readers. `adjusted(c, it, "div")` is still used by the detail chart's Chaos/Divine toggle.
- **Changes**: short / mid / long = now ÷ value at that horizon − 1, each clamped to [−70%, +200%].
- **Basket weight** per farm item: exchange `sqrt(volume)`, stash `sqrt(price × listings)`; 0 if no series or illiquid. With ≥3 weighted items no single item may exceed 40% of the total weight (cap then renormalise).
- **Farm index** (sparkline): 1 + weighted mean of `clamp(s[i]/s[0] − 1)` (each drop against its own price at the window start, same clamp as Changes), so it starts at 1 and ends at exactly 1 + the farm's long change; sparkline and detail chart (start = 100) show it. (Before Dec 2026 it averaged `min(4, s[i]/s[now])`, which let crashed items dominate and could point the chart down while the long change was up.) Farm short/mid/long: weighted mean of item changes. **Momentum score** = 0.5·short + 0.5·mid. **Breadth** = share of weighted items up over `mid`.
- **Supply** (`supply`): stash categories only (the currency exchange has no listing counts): listings now ÷ listings at the oldest snapshot in the window that has a count − 1 (needs ≥5 listings then). `tight` = listings −15% or more, ≥10 listings at the start, price up < 10% over the same span. Farm supply = basket-weighted mean over its stash items with a count; `supplyShare` = their weight share. Shown with ▲▼ in gold (fewer listings is not good/bad by colour); "supply ▼" tag when tight.
- **Signals**: removed in Dec 2026 (the user found the one-word Status badges unhelpful; readers judge the numbers themselves). They were (first match wins, thresholds × k): Cooling off (short < −5% and long > +5%) · Falling (mid < −7%) · Rising early (short > 3%, mid > 5%, long < 30%) · Fewer for sale (farm supply ≤ −12% with ≥25% of the basket in stash items, long < 30%) · Already up a lot (long > 30%, mid > 0) · Sudden jump (short > 12%) · Rising (score > 3%) · Flat. (Before Dec 2026: Fading, Early rise, Supply drying, Already ran, Sudden spike, Steady.)
- **Since pull** (Compare with pull): chaos price now vs a history snapshot. Farm since-pull = weighted mean, clamped.
- **Movers** (Prices tab, "What's moving"): one list, the 50 items with the biggest absolute change over the window (long horizon), up or down. Liquid, price ≥ 2c, and (stash or volume ≥ 1000c). The separate Just started / Supply drying up / Risers / Fallers sections were dropped in Dec 2026 as arbitrary.
- **Bosses** (`js/tabs/bossev.js`, data in `js/bossdata.js`): price movement only, **no profit per kill**: drop rates are not public (GGG publishes none; no source found in Dec 2026 has per-kill rates), and an EV built on guessed weights gave meaningless numbers, so it was removed. Per boss: entry cost now (Σ qty × price) and its change over the window; a drop price index (drops + extras weighted like a farm basket: stash `sqrt(price × listings)`, exchange `sqrt(volume)`, thin items 0, 40% cap; start = 1, `min(4, …)`); **Drops vs entry** = (1 + drops long) ÷ (1 + entry long) − 1, clamped: above 0 means drops got dearer relative to the entry. All in chaos; entry changes show the chaos amount too. Viscera are listed separately (Grim Fate only). Drop lists come from Maxroll boss guides, poedb boss pages and the poeatlasplanner / vtomes 3.30 viscera guides (poewiki blocks automated fetches); each list cites its sources. Uber entry quantity is 5 (Maxroll, Mar 2026) though the 3.30 viscera guides say 4; check in game. The "solo carry price" note per boss is kept in `localStorage` (`bossev.carry.<id>`), per browser.
- **Flips** (`js/tabs/flips.js`): current prices only (no window/unit). Two parts:
  - **Recipes** (`#frec`, from `latest.json`, shows at once): Combine pieces (`COMBINE`: [piece, count, whole], e.g. 100 Timeless splinters → emblem, 300 Simulacrum splinters, 10 Crescent → Maven's Writ, 20 shards → orb), Essence upgrades (3 of a tier → 1 of the next, same kind, `ESSENCE_TIERS`, vendor recipe) and Oil upgrades (3 → 1 next colour at Cassia, `OIL_TIERS`). Cost = count × piece price; only profitable rows are shown (losers counted), ranked by return; a side under the liquid threshold (200c traded) gets a "thin" tag. The search box filters these too.
  - **Gems** (`#flist`, loads `extra.json` lazily): gem levelling. Gems whose level-1 or finished variant has fewer listings than "Min listings" (3/5/10/20/50/100, default 10; `flips.min`) are hidden and counted. Default order: profit per gem for the "Profit from" route (best / level and sell / level and Vaal); every column sorts on click. Above the full list, **Exceptional gem Vaal** (`exceptionalSection`) shows every liquid gem with a max level under 20 (Enlighten/Empower/Enhance, their Awakened versions, low-cap gems like Brand Recall), profitable or not: buy at max level, the +1 level corrupted hit (12.5%), average miss, EV of one Vaal, profit for "Vaal a bought gem" (EV − orb − max-level price) and "Level from 1, then Vaal". "Exceptional" is tagged by name only. poe.ninja prices are asking prices, so profits are ceilings. (Base pick-ups, cluster bases, bulk vs single and unid-vs-identified sections were built and dropped in Dec 2026 as not useful.)
  - Per gem name, max level M = highest uncorrupted level variant (20 normal; Awakened and Exceptional gems lower, quality ignored). Buy = cheaper of `1` + 20 Gemcutter's Prisms or `1/20`; sell `M/20`. Vaal EV (`FLIP_VAAL`): 25% no change (`M/20c`), 25% Vaal gem (`Vaal X` or `Vaal X (X of Y)`, else no change), 12.5% +1 level (`M+1/20c`), 12.5% −1 level, 25% quality ±1–10 capped at 23 (from 20%: up reaches 23% 8 in 10). Unpriced or thin outcomes fall back to a lower variant (`20c`, else the buy price). Transfigured = "X of Y" where gem X exists. Vaal gems are skipped. Levelling time not counted.
- `FARMS` drop lists (category + name regex) are editorial assumptions — update them when a patch changes drops.

## Design ("Atlas Night")

- Dark only: flat near-black (the noise texture and radial glows, gradient card borders, round icon medallions and spaced-capital labels were dropped in Dec 2026 as looking AI-made); gold only on what is clickable or selected. Section labels (`.eyebrow`) are plain 16 px headings; top cards say "#1". Fonts (self-hosted in fonts/): Alegreya (display, farm names) and IBM Plex Sans with tabular figures (numbers). Cormorant Garamond + Inter were dropped in Dec 2026 as looking generic.
- Item names use in-game colours via `rarity(category)` in `js/ui.js`: currency `#aa9e82` (default), unique `#af6025`, divination `#0ebaff`, gem `#1ba29b`, magic `#8888ff` (maps), rare `#ffff77` (beasts), normal `#c8c8c8` (base types, cluster jewels).
- Every change shows an arrow (▲ ▼ ◆) plus colour, never colour alone; ±1.5% is the flat band.
- Icons: `icon(it, category, size)`. Divination cards have no art from poe.ninja and get a CSS card glyph.
- Full width: `main`, the bar and the footer have no max-width, only a side gutter `--gut` (16–44 px).
- **Plain words** (Dec 2026 simplification): the UI says Trend (momentum score), Last 3h/10h/24h (short/mid/long), For sale (supply), rarely traded (thin), Since then / Compare with earlier prices (compare with pull), Loot vs entry (Bosses). Code and this file keep the old internal names.
- **Header and toolbar**: no page heading (the per-tab heading + subtitle was removed in Dec 2026; a visually hidden `h1` remains). Toolbar: three chips on the right (league, 1 Divine, "Updated X ago" `#age`; phones hide the league chip), and "Look back" buttons (`#winseg`), `#status` (only loading messages and problems), **Options ▾** popover (`#opts`: Rank farms by `#sort`, Compare with earlier prices `#since`, Other time range `#window` + custom, the market facts `#mfacts` that used to be chips, the coverage line `#coverage`), and **?** (`#guidebtn`) for the guide. Flips shows "Current prices" instead of the window buttons. The guide is closed unless the visitor opened it (`localStorage.guide = "1"`). No first-visit popup, no keyboard hints, no explainer paragraph under the farm list (removed Dec 2026).
- Farms tab ("Split", Dec 2026, picked from mockups in `mockups/`, G): left, "Best farms right now": the top 3 by the current sort as cards (icon cluster of the 4 most valuable liquid drops beside the big number, a one-line reason — the drop with the biggest weighted long change and how many drops moved the same way, `reason()` in farms.js — spark, short/mid/long; on phones the cards stack and drop the spark and short/mid/long), then every farm as a one-line row (34 px icons, name, top drop, spark, short/mid/long, a "Since pull" column when comparing). The list uses the full width: name column up to 420 px, then a **Top drop** column (the farm's most valuable drop + price, sorts by price) that takes the remaining space, then a 180 px chart and the changes. Between 761 and 1399 px Top drop is hidden. A full-width stretched chart was tried and looked odd. Charts here and in the top-3 cards use `spark(..., stretch)` (`preserveAspectRatio="none"`, no end dot) to fill their box. **No docked pane** (removed Dec 2026: an always-open detail confused new visitors): clicking a card or row opens the farm's detail in the drawer. From 1101 px the drawer is non-modal (`lightDrawer` in detail.js): it sits under the bar on the right, no backdrop and no scroll lock, the clicked row gets `.sel`, another row swaps its content, ↑/↓ walk the list, and a click elsewhere, Esc or ✕ closes it; switching tabs closes it too. From 1101 px the drawer is 880 px wide so the drops table shows every column. Below 1101 px it is the modal drawer / bottom sheet as before. Entry cost, biggest riser and the drop table live in the detail.
- Prices and Bosses work like Farms (Dec 2026: the always-open right pane was dropped there too): full-width lists, a click opens the detail drawer, ↑/↓ walk the rows. Prices ("What's moving" = movers.js, "Search all items" = items.js, switch saved in `localStorage["prices.view"]`; old saved tabs `movers`/`items` open the matching view): every `itemRows` row is clickable (`tr[data-item][data-row]`, 28 px icons); the chart column stretches (24% of the table) so rows don't look empty. Bosses: rows are `.lr.br` divs (`data-row="boss:<id>"`) with the boss name, a Top drops column (2 drops + price, hidden 761–1399 px), entry cost, entry and loot changes with sparks, Loot vs entry; a click calls `openPanel("boss", id)`, rendered by the panel bossev.js registers (`registerPanel` in detail.js: `{title, exists, render → {head, html}, mount}`). An item opened from a farm or boss drawer gets a ← back link to it. `splitView`/`mountSplit`/`setDock` remain in detail.js but no tab docks now. Flips has no pane (its tables are wide) and is capped at 1500 px; a switcher at the top (`.fshow`, `localStorage["flips.show"]`) shows Everything or one section (Combine pieces, Essences, Oils, Exceptional gem Vaal, Gem levelling; sections are `section.fsec[data-fs]`), and hides the gem settings for recipe sections. On phones the cards and market pills scroll sideways, list rows go two-line, and tables move price under the name.
- **Explanations** (`js/glossary.js`): tooltips only for the site's own maths and caveats (Dec 2026: Look back, Last 24h/3d/7d, Since then, Compare, Traded/listed, Rarely traded and Chart lost theirs; the guide keeps every entry). Any element with `data-gl="<key>"` (an entry of `GLOSS`) or `data-tip="text"` shows a tooltip on hover, keyboard focus or tap; `gl(key)` writes the attribute. Text terms get a dotted underline. On touch, tapping a term shows its tip instead of opening the row it sits in (except table headers, which still sort). "How to read this" (`#guide`, the ? button `#guidebtn`) is closed by default and stays as the visitor left it (`localStorage.guide`).
- Sparklines share one hover/touch tooltip (`initTooltips`). Tab switches fade in (`#view.enter`); `prefers-reduced-motion` turns animation off. `index.html` ships skeleton placeholders shown until the first render.

## Frontend behaviour

- **Sorting** (`js/sort.js`): every table header (`th`) and `.lhead` column of a list (rows are `details` or plain `.lr` divs) in `#view` or the detail panel sorts on click (Enter/Space too): numbers high→low first, text A→Z, click again to reverse, ▲/▼ shows on the header. Values: a cell's `data-t` (text) or `data-v` (number), else its first line with a digit ("2.3 div" → chaos via `div`, "156c", "+12%", "1,234 listed"); "–"/empty sort last. Gem detail rows (`tr.fxrow`) move with their row. A sort is remembered per table (`data-sort-id`, else header text + position) and re-applied on re-render (MutationObserver). The global Sort by and the Bosses sort select clear it (`clearSorts`). All items shows 150 rows, so it sorts its whole filtered list itself (`sortState("items")` + the `tablesort` event) before cutting. Phones hide `.lhead` and `.opt` columns (and the "Last " in item table headers, `.lw`), so those can't be clicked there. On phones no page or table scrolls sideways (Flips tables wrap their cells).

- Loads `data/latest.json` and the league's history `index.json` on start. There is no refresh button (removed Dec 2026): the "Updated X ago" chip (`#age`) is plain text, re-ticks every minute and turns amber past 3 h.
- **Rollups**: a quick window first loads `data/history/<slug>/roll-<k>.json` (built at deploy by `scripts/rollup.mjs` from `planGrid`, the same grid code; columnar `{keys, t, div, cols, p, v}`), which fills the snapshot cache; any hour it lacks is fetched on its own. Locally the file is missing (404) and the page falls back to single snapshots.
- Changing the window rebuilds the timeline (status shows "Loading n of m hourly pulls…"), then re-renders the tab and an open detail panel.
- **Detail panel** (`js/detail.js`): right drawer (bottom sheet on phones), Esc / ✕ / backdrop closes (wide screens: a click outside it, no backdrop; see Farms tab). A tab can dock it instead: wrap the tab's HTML in `splitView(html)` and call `mountSplit(root)` in `mount`. Rows are elements with `data-row` ("Category|id" for an item, else a farm name) plus `data-item`/`data-farm` for the click; on screens ≥ 1101 px the detail renders in the `#dside` pane (no ✕, no backdrop), the shown row gets `.sel`, ↑/↓ walk the rows, and each tab remembers its last pick (else its first row). After redrawing part of a list call `wireRows(el)`. `app.js` calls `setDock(null)` before every tab's `mount`. Item: price, traded/listed, short/mid/long (chaos % and amount), supply, chart. Farm: momentum, changes, breadth, supply, chart of the drop-value index (start = 100), heaviest drops (click one → item, with a back link). Chart: price line (dashed over the sparkline part), volume bars underneath (listings for stash, chaos traded for exchange; for farms the exchange drops' traded chaos, else listings), crosshair by pointer, touch or arrow keys with a readout above, Chaos/Divine toggle.
- "Compare with earlier prices" (internally "compare with pull") offers the nearest snapshot to 1h/3h/6h/12h/1d/2d/3d/5d/7d ago and loads it on demand.
- Footer must keep: data from poe.ninja; the past-league dumps credit (CC BY-SA 3.0); not affiliated with Grinding Gear Games. Above that: "side project by Wispforge" and a short **What's new** line (update it when something ships).

## Operations

- **Hosting**: repo `Wispforge/lootscout` (public, under a GitHub organisation so the URL and commits don't show the owner's name), site `https://wispforge.github.io/lootscout/`. A custom domain is planned (then the URL won't say GitHub at all). The previous repo is private, its Pages and workflow off; history was restarted with one fresh commit in Dec 2026. Commits in this folder use a neutral identity (local git config `LootScout <lootscout@wispforge.github.io>`); never commit with the owner's personal name or email.
- **Hourly clock**: GitHub's own schedule skipped most hourly runs (3 in 3 days), so a cron-job.org job POSTs `workflow_dispatch` at :07 with `{"ref":"main","inputs":{"source":"timer"}}`, authenticated by a fine-grained token (Wispforge, this repo only, Actions read/write, 1-year expiry; renew before it lapses). The `check` job (no permissions; `inputs.source` only via env, never pasted into the script) skips timer and schedule runs when the **live site's** `latest.json` is under 50 min old, so the :37 backup fills hours the timer missed and redoes a deploy that failed after its data was committed. The deploy step retries once after 60 s. Push and manual runs always fetch.
- Free limits: public repo → Actions minutes are free (a run is ~3.5 min, ~2,500 min/month; a private repo's 2,000 would not cover it). Pages: 1 GB site (icons ~37 MB + ~38 MB history per month: stop deploying old leagues' history after a few leagues), ~100 GB/month soft bandwidth (~1–1.5 MB per first visit). Repo grows ~1–1.5 MB/day; trim old leagues' history after about a year.
- Manual run: `gh workflow run fetch.yml` then `gh run watch`.
- The workflow checks out `main` (not the triggering commit), and the data commit is rebased with `-X theirs` (this run's prices win), so a push-triggered run queued behind an hourly one doesn't fail on a data conflict.
- GitHub disables scheduled workflows after 60 days with no repository activity; the bot's hourly commits count as activity, but if the schedule stops, re-enable it under Actions.
- Pages source is **GitHub Actions** (not a branch). The "Build site" step copies only `index.html 404.html favicon.svg og.jpg css js data fonts` into `_site/` (minus `data/icons.json`), the icons as WebP from `.cache/webp` (`ICON_EXT` in js/config.js is switched to `webp`; PNGs if the conversion step failed), and runs `scripts/rollup.mjs` (not scripts, mockups, CLAUDE.md, README or the workflow), so a new top-level site file must be added to that `cp` line. It also appends `?v=<short commit>` to every relative module import (static and `import()`) and to the stylesheet/entry links (so a deploy never mixes cached old and new modules), and replaces `__SITE__` in `index.html` and `404.html` with the Pages `base_url` (absolute og:url / og:image). The site must not link to the repository.
- The fetch User-Agent names the site URL (`SITE_URL`, from configure-pages) and, if the repo **secret** `FETCH_CONTACT` is set (a throwaway address; a secret so it stays out of the public run logs), a contact. Only poe.ninja and the trade site see it.
