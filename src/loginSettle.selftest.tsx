// src/loginSettle.selftest.tsx
// Run: npx tsx src/loginSettle.selftest.tsx
// The settle of a sign-in page: one set of defaults, figures that can be changed, a style that adds no element, and a stylesheet that rests at the part's own place and stops for a person who asked for less motion.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LOGIN_SETTLE_CSS, LOGIN_SETTLE_DEFAULTS, LOGIN_SETTLE_NAME, LoginSettleStyle, loginSettleStyle } from "./loginSettle";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const s = (o = {}) => loginSettleStyle(o) as Record<string, string>;

ok("the defaults are 0.3rem, 560 ms, no wait", LOGIN_SETTLE_DEFAULTS.distanceRem === 0.3 && LOGIN_SETTLE_DEFAULTS.durationMs === 560 && LOGIN_SETTLE_DEFAULTS.delayMs === 0);
ok("the style names the animation and plays it once, with its start held until a delay is over", s().animation === `${LOGIN_SETTLE_NAME} 560ms ease-in-out 0ms backwards`);
ok("the distance is in rem, so it follows the app's one scale", s()["--dsp-settle-d"] === "0.3rem");
ok("each figure can be changed on its own", s({ distanceRem: 0.5 })["--dsp-settle-d"] === "0.5rem" && s({ durationMs: 300 }).animation.includes(" 300ms ") && s({ delayMs: 120 }).animation.includes(" 120ms backwards"));
ok("the stylesheet defines the keyframes, rests with no transform, and stops under reduced motion",
  LOGIN_SETTLE_CSS.includes(`@keyframes ${LOGIN_SETTLE_NAME}`) && /100%\s*\{ transform: none; \}/.test(LOGIN_SETTLE_CSS) && LOGIN_SETTLE_CSS.includes(`prefers-reduced-motion: reduce) { [style*="${LOGIN_SETTLE_NAME}"] { animation: none !important; } }`));
ok("the shake is from side to side only: every step moves along x and never along y", (() => { const steps = LOGIN_SETTLE_CSS.match(/translate3d\([^;]*\)/g) ?? []; return steps.length === 5 && steps.every((t) => /, 0, 0\)$/.test(t)); })());
ok("it swings to both sides: some steps are to the right (positive), some to the left (negative), and it ends at rest", /translate3d\(var\(--dsp-settle-d\), 0, 0\)/.test(LOGIN_SETTLE_CSS) && /\* -0\.8\)/.test(LOGIN_SETTLE_CSS) && /\* 0\.55\)/.test(LOGIN_SETTLE_CSS) && /100%\s*\{ transform: none; \}/.test(LOGIN_SETTLE_CSS));
ok("every step is a multiple of the one distance (no size of its own), so a different distance changes nothing else", !/\d(px|rem)\b/.test(LOGIN_SETTLE_CSS.replace(/@media[^\n]*/, "")));
ok("the style component draws one <style> element and nothing else", (() => { const h = renderToStaticMarkup(createElement(LoginSettleStyle)); return h.startsWith("<style") && h.endsWith("</style>") && h.includes(LOGIN_SETTLE_NAME); })());
console.log(`loginSettle: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
