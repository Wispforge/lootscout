# Starter prompt: the Investments tab (paste into a new chat in this folder)

Written 2026-12-08. Multi-session build: phases end at ★ checkpoints where you stop, report and wait for me.

---

We're adding an **Investments** tab to LootScout. Some items rise in price almost every league:
Mirror of Kalandra, the Searing Exarch's invitation (Incandescent Invitation), and others. I want a page that
shows, from past leagues, **how each of these usually moves through a league**, where this league stands
against that, and **which ones are the best buys for the amount of currency I have**.

## Read first, in this order
1. `CLAUDE.md`: architecture, data layout, scoring rules, design ("Atlas Night"), operations. Binding.
2. `js/app.js` (the `TABS` registry), `js/timeline.js`, `js/metrics.js`, `js/detail.js` (the chart),
   `js/tabs/flips.js` (a tab that ignores the time window: a good model).
3. `scripts/fetch.mjs`: how we fetch politely.

`git pull` first: the hourly Action commits prices to `main`. Work on a branch off `main`.

## Facts already checked (2026-12-08)
- **poe.ninja publishes past-league dumps**: https://poe.ninja/poe1/data ("Raw Economy Data Dumps"). One zip per
  league, `https://poe.ninja/poe1/api/data/dumps/dump?name=<League>`, from Essence (2016) to Allflame. Each zip holds
  semicolon-separated CSVs, **one line per item per day**: a currency file
  (`League; Date; Get; Pay; Value; Confidence`) and an items file (columns not seen yet). Each zip also contains
  the hardcore league and Standard for the same dates: keep **softcore challenge leagues only**.
- Some names are listed more than once (Ancestors ×3, Phrecia ×3, Allflame ×2): probably events or Ruthless.
  Find out before using them.
- **Licence: CC BY-SA.** Anything we publish that is derived from the dumps must credit poe.ninja and carry the
  same licence. Say how you'll do that (footer line plus a note next to the data file) before Phase 3.
- `poe.ninja/data` and `poe.ninja/docs/api` return 403 to automated fetchers; open them in the built-in browser.
- This league (Covens) is already covered hourly from 2026-12-01: Mirror of Kalandra, Mirror Shard, Hinekora's Lock,
  Fracturing Orb, Awakener's Orb are in `Currency`; the invitations are in `Invitation`. `LEAGUE_START.covens` in
  `js/config.js` is still commented out: the league day needs it, so find the real start date and set it.

## The ideas that make this more than a price list
Think these through. Push back where you disagree.

1. **League day, not calendar date.** Align every league on day 0 = its first day in the dump. The main chart is
   price by league day: a band (min to max, plus the median line) over the last N leagues, with **this league drawn
   on top**. "Mirror is 12% under its usual day-9 price" is the sentence the page exists for.
2. **Beat holding divines, not just "goes up".** Chaos loses value over most leagues, so almost everything rises in
   chaos. Measure each item's return in divines (and before 3.19, when the Exalted Orb was the top currency, say
   how you handle it). The question is "is this better than sitting on my divines?". Show the chaos number too.
3. **Buy day and sell day.** An investment is "buy around day X, sell around day Y". For each item: the usual peak
   day, the median and the worst return for the buy and sell days I choose, and how many of the last N leagues it
   went up (hit rate). Default buy day = today's league day.
4. **The budget planner.** Inputs: how much I have (in divines), the buy day (default today), the sell day. Output:
   which items I can afford and how to split the budget. Rules: whole units only (no half mirrors); a cap per item
   based on how much trades per day, because buying or selling more than a small share moves the price; spread over
   a few items rather than all in one; rank by a risk-aware number you explain in one plain sentence. No black box:
   every row says why it's there.
5. **Find candidates, don't just trust my list.** Scan every item in the dumps for things that rise reliably.
   With thousands of items and ~20 comparable leagues, some will look reliable by luck. Guard against that: a
   minimum number of leagues, a liquidity floor, and pick the rules on older leagues and test them on the newest
   ones. The final list is editorial, like `FARMS`: I approve it.
6. **"How this advice would have done."** A backtest panel: following this page on day N of each of the last 8
   leagues, with my budget, what would I have made? If the answer is "not much", the page must say so.
7. **Things that break history.** A patch can change an item's supply: a league mechanic that drops it, a rework,
   the currency exchange added in 3.25. Keep a per-item note list ("drops more from Covens' mechanic") and a
   setting for which leagues count (default: recent leagues only; you propose the cut-off with numbers).
8. **Honesty.** poe.ninja prices are asking prices, not sales. Mirrors and other very expensive items are thin and
   can be price-fixed: use the dump's `Confidence` column and the listing counts, and show a "rarely traded" tag
   like the rest of the site. Prices are in-game currency; nothing here is real-money advice.

## Phases
**Phase 0: facts ★.** Download two or three dumps (one old, one recent, one event or Ruthless) to a git-ignored
`.cache/dumps/`. Report: the item CSV columns, which of our categories exist (invitations, uniques like Mageblood
and Headhunter, fragments), how names changed across leagues, what the duplicate names are, file sizes, and
whether this league's full daily history is available from poe.ninja (only through a documented endpoint, else we
use our own hourly history). Stop and report.

**Phase 1: data ★.** `scripts/dumps.mjs` (Node, no dependencies, one download at a time, generic User-Agent, cached
so each zip is fetched once): reduce every comparable softcore league to a small committed file,
`data/invest/history.json` (daily price, divine rate, confidence and volume where present, per watched item per
league), plus `data/invest/leagues.json` (name, start, length, patch). Keep it small: the site downloads it. Then a
research report in `docs/INVESTMENTS-RESEARCH.md`: every candidate the scan finds, with hit rate, median and worst
return in divines, usual peak day and liquidity, and your proposed watch list. Stop: I pick the list.

**Phase 2: the model ★.** `js/invest.js`: league-day alignment, returns in divines and chaos, hit rate, the
planner and the backtest. Tests with `node --test` (`test/invest.test.mjs`, the first tests in this repo) on small
made-up leagues whose answers you work out by hand. Report the backtest for my approved list. Stop.

**Phase 3: design ★.** Load the frontend-design skill. Three mockups in `mockups/` in the Atlas Night style:
the item list with the band chart, the budget planner, the backtest. Real numbers from Phase 2. Recommend one and
say why. Stop for my pick.

**Phase 4: build.** The tab (`js/tabs/invest.js`, in `TABS`), item details in the existing drawer, the planner,
the backtest, glossary entries for every new term, phones included. Lazy-load `data/invest/*.json`. Add
`data/invest` to whatever the "Build site" step needs (it already copies `data`). Check it in the browser:
desktop and phone width.

**Phase 5: wrap up.** Update `CLAUDE.md` (data layout, scoring rules, a new "Investments" section), the footer
credit, the guide. Say what you didn't verify.

## Rules
- Plain words on the page, like the rest of the site. Explain every term in the glossary.
- Fetch poe.ninja politely (CLAUDE.md "Fetch politely"). Never put personal information in a User-Agent, a commit
  or a file. Commits use this folder's local git identity.
- The site must not link to the repository.
- Each phase ends with: what works, what doesn't, what you didn't verify, and the next decision you need from me.
