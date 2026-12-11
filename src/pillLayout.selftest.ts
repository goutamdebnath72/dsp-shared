// src/pillLayout.selftest.ts
// Run: npx tsx src/pillLayout.selftest.ts
// The arithmetic of the pill column chart: bar heights, the accent bar, empty months, and the package export.
import { readFileSync, readdirSync } from "node:fs";
import { PILL_MIN_PCT, pillLayout } from "./pillLayout";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log("FAIL", name); } };
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const src = readFileSync(new URL("./PillColumns.tsx", import.meta.url), "utf8");

const a = pillLayout([10, 40, 20, null, 0]);
ok("the tallest bar is the accent", a.peak === 1);
ok("the tallest bar fills the plot", a.pct[1] === 100);
ok("a half-size value is half as tall", pillLayout([50, 100]).pct[0] === 50);
ok("a month with nothing yet has no bar", a.pct[3] === null);
ok("a zero is a stub, not nothing", a.pct[4] === PILL_MIN_PCT);
ok("no bar is shorter than a stub", pillLayout([1, 1000]).pct.every((p) => p !== null && p >= PILL_MIN_PCT));
ok("equal tallest bars: the first is the accent", pillLayout([5, 9, 9]).peak === 1);
ok("nothing above zero: no accent", pillLayout([0, null, 0]).peak === -1);
ok("an empty list is safe", pillLayout([]).peak === -1 && pillLayout([]).pct.length === 0);
ok("a negative value is drawn as a stub, never below the line", pillLayout([-5, 10]).pct[0] === PILL_MIN_PCT);
ok("NaN and Infinity are treated as nothing", pillLayout([Number.NaN, Infinity, 10]).pct.slice(0, 2).every((p) => p === null) && pillLayout([Number.NaN, 10]).peak === 1);
{
  // two files of src whose names differ only by capitals (PillColumns.tsx and pillColumns.ts) are ONE file on macOS and Windows: an import then picks the wrong one
  const stems = new Map<string, Set<string>>();
  for (const f of readdirSync(new URL(".", import.meta.url))) { const stem = f.split(".")[0]; const k = stem.toLowerCase(); stems.set(k, (stems.get(k) ?? new Set()).add(stem)); }
  const clashes = [...stems.values()].filter((v) => v.size > 1).map((v) => [...v].join(" / "));
  ok(`no two files of src differ only by capitals${clashes.length ? ": " + clashes.join(", ") : ""}`, clashes.length === 0);
}
ok("it uses no animation library (IMS has none)", !/framer-motion/.test(src.replace(/\/\/.*$/gm, "")));
ok("no fixed px size", !/(?<![\w.-])(?!1px)\d+(\.\d+)?px/.test(src.replace(/\/\/.*$/gm, "")));
ok("the apps can import it", pkg.exports["./PillColumns"]?.default === "./src/PillColumns.tsx");
console.log(fail ? `pillLayout: ${fail} FAILED` : `pillLayout: all ${pass} checks passed`);
process.exit(fail ? 1 : 0);
