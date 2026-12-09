// Money formatting and parsing per game. Pure (no DOM, no state), so tests can import it.
// PoE1's base unit is chaos ("c"), PoE2's is exalted ("ex"); both switch to divines from 1 div up.
// `div` is always "base units per Divine Orb" (latest.json "div").

/** Plain number: 1,234 · 37 · 2.5 · 0.31 */
export const num = v => v >= 1000 ? Math.round(v).toLocaleString("en-US") : v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toPrecision(2);

export const UNITS = {
  c: { sym: "c", name: "chaos", Name: "Chaos", orb: "Chaos Orb" },
  ex: { sym: "ex", name: "exalted", Name: "Exalted", orb: "Exalted Orb" },
};

/** Helper for one base unit: fmt(37, 400) → "37ex", fmt(800, 400) → "2.0 div". */
export function money(unit = "c") {
  const u = UNITS[unit] || UNITS.c;
  const fmt = (v, div) => v >= div ? num(v / div) + " div" : num(v) + u.sym;
  return {
    ...u, unit,
    fmt,
    base: v => num(v) + u.sym,                               // never switches to divines
    signed: (d, div) => (d > 0 ? "+" : d < 0 ? "−" : "±") + fmt(Math.abs(d), div),
    /** First money or % figure in a line of text, in base units: "2.3 div" → 2.3 × div, "156c" / "37ex" → 156 / 37,
     *  "+12%" → 12. null when the line has no number. */
    parse(line, div) {
      const m = /([+\-−]?)\s*(\d[\d,]*(?:\.\d+)?)\s*(div|ex\b|c\b|%)?/.exec(line || "");
      if (!m) return null;
      let v = Number(m[2].replace(/,/g, ""));
      if (m[1] && m[1] !== "+") v = -v;
      if (m[3] === "div") v *= div || 1;
      return v;
    },
  };
}
