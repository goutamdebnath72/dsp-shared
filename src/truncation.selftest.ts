// src/truncation.selftest.ts
// Run: npm test      (or: npx tsx src/truncation.selftest.ts)
import { isCutOff, isHold, HOLD_MS, HOLD_SLOP_PX, readableText, TRUNCATION_CSS, LIVE_ATTR, type BoxFacts } from "./truncation";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ""}`); } };

const truncate: BoxFacts = { textOverflow: "ellipsis", overflowX: "hidden", whiteSpace: "nowrap", display: "block", scrollWidth: 240, clientWidth: 160 };
ok("a Tailwind `truncate` box with hidden letters is cut off", isCutOff(truncate));
ok("one that fits is not", !isCutOff({ ...truncate, scrollWidth: 160 }));
ok("an overflow of a pixel is rounding, not a hidden letter", !isCutOff({ ...truncate, scrollWidth: 161 }));
ok("a plain clip (no ellipsis) is left alone", !isCutOff({ ...truncate, textOverflow: "clip" }));
ok("visible overflow is left alone", !isCutOff({ ...truncate, overflowX: "visible" }));
ok("a text that wraps is left alone", !isCutOff({ ...truncate, whiteSpace: "normal" }));
ok("a clamp to several lines is left alone", !isCutOff({ ...truncate, display: "-webkit-box" }));
ok("a pre line cut by an ellipsis counts", isCutOff({ ...truncate, whiteSpace: "pre" }));
ok("white space runs become one space", readableText("  Pending \n   Incidents  ") === "Pending Incidents" && readableText(null) === "");
ok("the hiding rule names the attribute and the letters only", TRUNCATION_CSS.includes(LIVE_ATTR) && TRUNCATION_CSS.includes("transparent"));
ok("an ordinary click is not a hold", !isHold(120, 0));
ok("a hold that long and that still freezes", isHold(HOLD_MS, 0) && isHold(HOLD_MS + 500, HOLD_SLOP_PX));
ok("a long press that drifts is a drag, not a hold", !isHold(HOLD_MS + 500, HOLD_SLOP_PX + 1));
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
