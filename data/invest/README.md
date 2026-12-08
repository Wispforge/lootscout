# Investments data

`history.json` and `leagues.json` are derived from poe.ninja's raw economy data dumps
(https://poe.ninja/poe1/data), which poe.ninja publishes under the Creative Commons
Attribution-ShareAlike 3.0 licence (CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0/).
These two files are shared under the same licence:
you may copy and adapt them if you credit poe.ninja and share your version under CC BY-SA too.

Changes made: only the softcore challenge leagues listed in `leagues.json` are kept, and only the
items the Investments tab watches; daily prices are rounded to 4 significant digits, and each
league's days are counted from its first day in the dump. Where an item was renamed or split into
variants, its names are merged day by day; single-day prices more than 4 times off the surrounding
week's median (in divines) are dropped as errors.

Built by `scripts/dumps.mjs`. Not affiliated with poe.ninja or Grinding Gear Games.
