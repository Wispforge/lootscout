// PoE1's categories, farms and league dates now live in js/games.js (with PoE2's); re-exported here
// so older imports keep working. Changing a PoE1 farm = editing FARMS in js/games.js.
export { EX, ST, CORE, LABEL, LEAGUE_START, FARMS } from "./games.js";
/** Icon file type: the deploy converts icons/*.png to WebP and changes this to "webp" (.github/workflows/fetch.yml). */
export const ICON_EXT = "png";
