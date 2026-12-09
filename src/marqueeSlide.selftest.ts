// src/marqueeSlide.selftest.ts
// Run: npm test      (or: npx tsx src/marqueeSlide.selftest.ts)
import { MARQUEE_MAX_MS, MARQUEE_MIN_MS, marqueeDurationMs, marqueeOverflows } from "./marqueeSlide";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ""}`); } };

ok("a label that fits does not rotate", !marqueeOverflows(100, 100) && !marqueeOverflows(80, 100));
ok("an overflow of a pixel or less is rounding, not a hidden letter", !marqueeOverflows(100.4, 100) && !marqueeOverflows(101, 100));
ok("two pixels over is a real overflow", marqueeOverflows(102, 100));
ok("nonsense in never rotates", !marqueeOverflows(NaN, 100) && !marqueeOverflows(100, NaN));
ok("a short turn is not made quicker than the minimum", marqueeDurationMs(20) === MARQUEE_MIN_MS);
ok("a very long turn is not made slower than the maximum", marqueeDurationMs(100000) === MARQUEE_MAX_MS);
ok("in between, the time grows with the turn", marqueeDurationMs(300) > marqueeDurationMs(200) && marqueeDurationMs(200) > 0);
ok("no turn, no time", marqueeDurationMs(0) === 0 && marqueeDurationMs(NaN) === 0);
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
