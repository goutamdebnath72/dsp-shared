// src/slideRow.selftest.tsx
// Run: npx tsx src/slideRow.selftest.tsx
//
// Guards the slow-mo continuity row (SlideTrack.tsx): the motion measured from the video, the style that uses it, the row's markup, and that nothing in it is a pixel size.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import SlideTrack, { SLIDE_SELECTOR } from "./SlideTrack";
import { SLIDE_LEAD, SLIDE_TRAIL, SLIDE_FRAMES, SLIDE_VIDEO_SECONDS, SLIDE_PACE, SLIDE_MAX_PAST, linearEasing, pastScale, scalePast } from "./slidePillCurves";
import { SLIDE_CSS } from "./slidePillCss";
import { translateShift, transformShift, itemShift } from "./slideShift";

let passed = 0, failed = 0;
const ok = (name: string, cond: boolean) => { if (cond) passed++; else { failed++; console.log("FAIL:", name); } };
const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const peak = (a: readonly number[]) => Math.max(...a);
const at = (a: readonly number[], first: (v: number) => boolean) => a.findIndex(first);

ok("the motion is 60 video frames (2 s at 30 a second), one value per frame, both edges", SLIDE_FRAMES === 60 && SLIDE_LEAD.length === 61 && SLIDE_TRAIL.length === 61 && SLIDE_VIDEO_SECONDS === 2);
ok("both edges start at 0 and end exactly at 1 (the pill ends on the item)", SLIDE_LEAD[0] === 0 && SLIDE_TRAIL[0] === 0 && SLIDE_LEAD[60] === 1 && SLIDE_TRAIL[60] === 1);
ok("the edge in front flies about 20% past the target and the edge behind about 15% (as measured)", peak(SLIDE_LEAD) > 1.17 && peak(SLIDE_LEAD) < 1.23 && peak(SLIDE_TRAIL) > 1.12 && peak(SLIDE_TRAIL) < 1.18);
ok("the edge in front starts first: it is 30% of the way before the edge behind has left by 5%, and it reaches the target (1) first", at(SLIDE_LEAD, (v) => v > 0.3) < at(SLIDE_TRAIL, (v) => v > 0.05) + 1 && at(SLIDE_LEAD, (v) => v >= 1) < at(SLIDE_TRAIL, (v) => v >= 1));
ok("the edge behind first pulls back a hair (below 0), the way a spring winds up", Math.min(...SLIDE_TRAIL) < -0.005);
ok("after the flight both edges come back past the target and creep in: they are under 1 between frames 36 and 48", SLIDE_LEAD.slice(38, 48).every((v) => v < 1) && SLIDE_TRAIL.slice(35, 50).every((v) => v < 1));
ok("the speed: the video's slow motion is 2 s; the pace 0.42 makes the move 0.84 s", SLIDE_PACE === 0.42 && /--dsl-pace:0\.42/.test(SLIDE_CSS) && /--dsl-dur:calc\(2s \* var\(--dsl-pace\)\)/.test(SLIDE_CSS));
ok("the easings are written as CSS linear() with a value for each frame", linearEasing([0, 1]) === "linear(0,1)" && SLIDE_CSS.includes(linearEasing(SLIDE_LEAD)) && SLIDE_CSS.includes(linearEasing(SLIDE_TRAIL)));
ok("a browser without linear() gets a spring-like cubic-bezier instead", /--dsl-lead:cubic-bezier\(/.test(SLIDE_CSS) && /@supports \(transition-timing-function:linear\(0,1\)\)/.test(SLIDE_CSS));
ok("going right the right edge uses the edge-in-front curve and the left the edge-behind one; going left it is the other way round", /\.dsl-track\[data-ready\] \.dsl-pill\{[^}]*left var\(--dsl-dur\) var\(--dsl-trail\),right var\(--dsl-dur\) var\(--dsl-lead\)/.test(SLIDE_CSS) && /\[data-dir='left'\] \.dsl-pill\{transition:left var\(--dsl-dur\) var\(--dsl-lead\),right var\(--dsl-dur\) var\(--dsl-trail\)/.test(SLIDE_CSS));
ok("a resize or the first drawing puts the pill in place without a slide (data-snap switches the transition off)", /\[data-snap\] \.dsl-pill\{transition:none!important\}/.test(SLIDE_CSS));
ok("motion is switched off for a person who asked for less of it", /prefers-reduced-motion:reduce\)\{\.dsl-track \.dsl-pill/.test(SLIDE_CSS));
ok("the items stand in front of the pill and their text changes colour while the pill arrives", /\.dsl-track \[data-slide-item\]\{position:relative;z-index:1;transition-property:color/.test(SLIDE_CSS));
ok("no size in the style or the component is a pixel size", !/\d\s*px\b/.test(SLIDE_CSS) && !/\d\s*px\b/.test(read("./SlideTrack.tsx").replace(/\/\/.*$/gm, "")) && !/\d\s*px\b/.test(read("./slidePillCss.ts").replace(/\/\/.*$/gm, "")));

const html = renderToStaticMarkup(
  <SlideTrack className="row" pillClassName="bg-x" role="radiogroup" aria-label="View">
    <button type="button" data-slide-item role="radio" aria-checked="true">A</button>
    <button type="button" data-slide-item role="radio" aria-checked="false">B</button>
  </SlideTrack>,
);
ok("the style is hoisted once, the row is a div with the pill (hidden from the screen reader) first, inside a clip box so the flight past the target stays within the row, then the app's own buttons untouched", /data-href="dsp-slide-track"/.test(html) && /<div class="dsl-track row" role="radiogroup" aria-label="View"><span class="dsl-clip" aria-hidden="true"><span class="dsl-pill bg-x"><\/span><\/span><button type="button" data-slide-item="true" role="radio" aria-checked="true">A<\/button>/.test(html));
ok("the chosen item is found by the marks the apps already use", ["aria-checked", "aria-selected", "aria-pressed", "aria-current", "data-active"].every((m) => SLIDE_SELECTOR.includes(m)));
const nav = renderToStaticMarkup(<SlideTrack as="nav"><a data-slide-item aria-current="page" href="/">x</a></SlideTrack>);
ok("it can be a nav", /<nav class="dsl-track">/.test(nav));
const pkg = JSON.parse(read("../package.json")) as { exports: Record<string, { default: string }> };
ok("the package gives the apps the row, its curves and its style", ["./SlideTrack", "./slidePillCurves", "./slidePillCss"].every((k) => pkg.exports[k]));

ok("a short move keeps all of the video's fly-past (two items of 124 px, pill 103 px wide: no scaling)", pastScale(250, 103) === 1 && pastScale(0, 100) === 1);
ok("a long move is scaled so the fly-past never exceeds what the video shows (half the pill's width): six items of 88 px, pill 80 px wide", (() => { const k = pastScale(528, 80); const past = (Math.max(...scalePast(SLIDE_LEAD, k)) - 1) * 528; return k < 0.4 && Math.abs(past - SLIDE_MAX_PAST * 80) < 1; })());
ok("the scaled curve starts at 0, ends at 1, is the same until it first reaches 1, and never flies past by more than the scale allows", (() => { const c = scalePast(SLIDE_LEAD, 0.25); const first = SLIDE_LEAD.findIndex((v) => v >= 1); return c[0] === 0 && c[c.length - 1] === 1 && c.slice(0, first).every((v, i) => v === SLIDE_LEAD[i]) && Math.max(...c) <= 1.0501; })());
ok("the scale is never above 1 and a very narrow pill keeps a little", pastScale(1, 1000) === 1 && pastScale(500, 10) > 0);
ok("a row with something hanging out of it (an open drop-down under a tab) is measured by its own size, not by the overhang: the pill's right and bottom edges use the row's client size unless the row scrolls", (() => { const src = readFileSync(new URL("./SlideTrack.tsx", import.meta.url), "utf8"); return /scrolls\(cs\.overflowX\)/.test(src) && /scrolls\(cs\.overflowY\)/.test(src) && !/box\.scrollHeight \/ rem/.test(src) && !/box\.clientHeight - \(r\.bottom/.test(src); })());
ok("the item's hover lift is taken off before the pill is measured, so the pill never stands 2px high (top border cut) while it slides", (() => { const src = read("./SlideTrack.tsx"); return /itemShift\(getComputedStyle\(item\), rect\.width, rect\.height\)/.test(src) && /top: rect\.top - sh\.y/.test(src) && !/transitionend/.test(src); })());
ok("slideShift: translate none = 0; '0px -2px' lifts 2px; a percentage is of the item's own size", (() => { const a = translateShift("none", 100, 50), b = translateShift("0px -2px", 100, 50), c = translateShift("10% 20%", 100, 50); return a.x === 0 && a.y === 0 && b.x === 0 && b.y === -2 && c.x === 10 && c.y === 10; })());
ok("slideShift: a matrix and a matrix3d give their move, 'none' gives none, both properties add up", (() => { const a = transformShift("matrix(1, 0, 0, 1, 3, -4)"), b = transformShift("matrix3d(1,0,0,0, 0,1,0,0, 0,0,1,0, 5,6,0,1)"), c = transformShift("none"), d = itemShift({ translate: "0px -2px", transform: "matrix(1, 0, 0, 1, 1, 1)" }, 10, 10); return a.x === 3 && a.y === -4 && b.x === 5 && b.y === 6 && c.x === 0 && d.x === 1 && d.y === -1; })());
ok("a row that starts with nothing chosen (the Raise form's Yes/No questions) stretches its pill out of the middle of the first answer: only after a press inside the row, with both edges let go from the middle", (() => { const src = read("./SlideTrack.tsx"); return /hadNone\.current = true/.test(src) && /performance\.now\(\) - clickedAt\.current < 1500/.test(src) && /setv\("--dsl-l", centre\); setv\("--dsl-r", widthPx \/ rem - centre\)/.test(src) && /addEventListener\("click", pressed, true\)/.test(src) && /removeEventListener\("click", pressed, true\)/.test(src); })());
console.log(`slideTrack selftest: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
