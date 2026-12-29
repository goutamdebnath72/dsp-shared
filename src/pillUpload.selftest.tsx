// src/pillUpload.selftest.tsx
// Run: npx tsx src/pillUpload.selftest.tsx
//
// Guards the shared upload pill (UploadPill.tsx, from the upload animation video I was given, my request 2026-12-28): the numbers I measured frame by frame, the markup, the one font file, that nothing is a pixel size, and a whole run of the stage on a stand-in page (drop, send, finish) without a browser.
import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import UploadPill, { LABEL_ROOM_U, labelFit } from "./UploadPill";
import { UPLOAD_FONT_FILE, UPLOAD_PILL_CSS } from "./uploadPillCss";
import { BUBBLE_COUNT, bubbleAt } from "./uploadPillBubbles";
import { EASE, Motion, curve } from "./uploadPillMotion";
import { END_HALF, REST, createStage, halfOf, shapeOf, table } from "./uploadPillStage";
import { CAPSULE_HALF_H, CAPSULE_HALF_W, distance, outlines } from "./uploadPillShape";
import { ARROW_TRACK, FILE_TRACK, HAND_TRACK } from "./uploadPillReplayData";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const F = 1000 / 30;

// ---- the numbers of the video
ok("the pill is 334 u wide and 92 u high (a capsule with a 7 u ring), measured on the video", CAPSULE_HALF_W === 167 && CAPSULE_HALF_H === 46 && /width:calc\(var\(--dup-u\) \* 334\)/.test(UPLOAD_PILL_CSS) && /height:calc\(var\(--dup-u\) \* 92\)/.test(UPLOAD_PILL_CSS));
ok("the pill closes up under its final width and settles back (a spring), as on frames 156 to 170", table(END_HALF, 51) < table(END_HALF, 58) && table(END_HALF, 43) === 167 && table(END_HALF, 58) === 92);
ok("the closing up runs from the full width to the final one without ever growing on the way down", END_HALF.every(([, v], i) => i === 0 || v <= END_HALF[i - 1][1] || i >= 10));
const sweep = EASE.sweep;
ok("the green sweep starts slowly and ends fast: 0 at the start, 1 at the end, never going back", sweep(0) === 0 && sweep(1) === 1 && Array.from({ length: 60 }, (_, i) => sweep((i + 1) / 60) >= sweep(i / 60)).every(Boolean) && sweep(0.5) < 0.3 && sweep(0.75) < 0.6);
ok("a curve made of points goes through them", curve([[0, 0], [0.5, 0.2], [1, 1]])(0.5) === 0.2 && curve([[0, 0], [1, 1]])(0.25) === 0.25);
ok("the dragged file and the hand were followed on 56 frames, the arrow on its way out", FILE_TRACK.length === 56 && HAND_TRACK.length === 56 && ARROW_TRACK[0][0] === 55 && ARROW_TRACK.every((r, i) => i === 0 || r[0] > ARROW_TRACK[i - 1][0]));
ok("the file's size is 1.17 times the card in the hand at the start and the card's own size over the pill", Math.abs(FILE_TRACK[0][3] - 1.174) < 0.02 && Math.abs(FILE_TRACK[26][3] - 1) < 0.02);
ok("there are three bubbles; none before the first frame, all gone after the last one", BUBBLE_COUNT === 3 && Array.from({ length: BUBBLE_COUNT }, (_, i) => bubbleAt(i, -1) === null && bubbleAt(i, 200) === null).every(Boolean) && bubbleAt(0, 10) !== null && bubbleAt(0, 10)!.y < bubbleAt(0, 4)!.y);

// ---- the engine
const m = new Motion<"a" | "b">({ a: 0, b: 5 });
m.go("a", 10, 100, EASE.linear);
m.go("b", 0, 100, EASE.linear, 50);
m.step(50);
ok("a move reaches half way at half the time, and one with a delay waits", Math.abs(m.values.a - 5) < 1e-9 && m.values.b === 5);
m.step(150);
ok("and both arrive exactly, then nothing is busy", m.values.a === 10 && m.values.b === 0 && !m.busy);

// ---- the outline
const cap = { hw: CAPSULE_HALF_W, hh: CAPSULE_HALF_H, bulbs: [], k: 14 };
ok("the capsule's outline is a distance field: inside at the middle, outside beyond the end, zero on the edge", distance(0, 0, cap) < 0 && distance(200, 0, cap) > 0 && Math.abs(distance(CAPSULE_HALF_W, 0, cap)) < 1e-6);
const bulbShape = shapeOf({ ...REST, bulb: 1, bulbX: 0 });
ok("with the round tile the outline rises above the capsule and falls below it, and is one closed line", distance(0, -CAPSULE_HALF_H - 10, bulbShape) < 0 && distance(0, CAPSULE_HALF_H + 10, bulbShape) < 0 && outlines(bulbShape, [0], 2)[0].length === 1);
ok("the finished pill is narrower than the full one", halfOf({ ...REST, end: 60 }) === 92 && halfOf({ ...REST, end: 0 }) === CAPSULE_HALF_W);

// ---- the markup
const html = renderToStaticMarkup(createElement(UploadPill as never, { onFiles: () => undefined }));
ok("one real button with the first words, the second words, a hidden file input and a status line", /<button[^>]*class="dup"/.test(html) && html.includes("Drop file to upload") && html.includes("Release to upload") && /<input[^>]*type="file"/.test(html) && /role="status"/.test(html));
ok("the pill can be told what files to take and how many", renderToStaticMarkup(createElement(UploadPill as never, { onFiles: () => undefined, accept: ".pdf", multiple: true })).includes('accept=".pdf"'));
ok("a disabled pill is a disabled button", /<button[^>]*disabled/.test(renderToStaticMarkup(createElement(UploadPill as never, { onFiles: () => undefined, disabled: true }))));
ok("the words can be changed", renderToStaticMarkup(createElement(UploadPill as never, { onFiles: () => undefined, idleLabel: "Drop photo to upload", doneLabel: "Added" })).includes("Drop photo to upload"));
ok("what is drawn over the pill (the replay's hand) is drawn in the same units", renderToStaticMarkup(createElement(UploadPill as never, { onFiles: () => undefined }, createElement("g"))).includes("dup-over"));

// ---- the look
ok("no px size at all but the 1 px hairline of the hidden status line (the one-scale rule)", !/(?<![\d.])(?!1px)\d+(\.\d+)?px/.test(UPLOAD_PILL_CSS.replace(/1px/g, "")), "px in the css");
ok("the typeface is Inter 600 from the app's own folder, and the master file is in dsp-shared", UPLOAD_FONT_FILE === "/fonts/inter/inter-latin-600-normal.woff2" && existsSync(new URL("./fonts/inter/inter-latin-600-normal.woff2", import.meta.url)) && existsSync(new URL("./fonts/inter/OFL.txt", import.meta.url)) && !/https?:\/\//.test(UPLOAD_PILL_CSS));
ok("the dark theme slims the ring and the gap (--dup-slim) and the light one keeps the video's", /--dup-slim:1;/.test(UPLOAD_PILL_CSS) && /--dup-slim:0\.4;/.test(UPLOAD_PILL_CSS));
ok("the video's own cream look is kept for the replay only (look=video) and the app look is the default", /data-look='video'/.test(UPLOAD_PILL_CSS) && /look = "app"/.test(read("./UploadPill.tsx")) && /look="video"/.test(read("./UploadPillReplay.tsx")));
ok("no CSS ellipsis anywhere in the pill (the shared truncation scroller would turn the hidden name)", !/text-overflow/.test(UPLOAD_PILL_CSS));
{
  const { fitName } = await import("./UploadPill");
  ok("a long file name is shortened in the text and keeps its extension", fitName("Screenshot 2026-12-28 at 10.png") === "Screensho….png" && fitName("a.png") === "a.png" && fitName("x".repeat(30)).length === 14);
}
ok("the dark page has its own colours", /\[data-theme='dark'\] \.dup-zone\{/.test(UPLOAD_PILL_CSS) && /--dup-ring:#56c2ff/.test(UPLOAD_PILL_CSS));
ok("a reduced-motion setting is read by the pill", /prefers-reduced-motion/.test(UPLOAD_PILL_CSS) && /prefers-reduced-motion: reduce/.test(read("./UploadPill.tsx")));
ok("the replay plays the real pill (no second drawing): it only imports UploadPill and drives its stage", /import UploadPill from "\.\/UploadPill"/.test(read("./UploadPillReplay.tsx")) && /s\.drop\(/.test(read("./UploadPillReplay.tsx")) && /s\.complete\(/.test(read("./UploadPillReplay.tsx")) && !/<path d="M-29\.5/.test(read("./UploadPillReplay.tsx")));

// ---- a whole run of the stage on a stand-in page: drop, send, finish
type El = { style: Record<string, unknown> & { setProperty(k: string, v: string): void }; attrs: Record<string, string>; setAttribute(k: string, v: string): void; getTotalLength(): number; textContent: string; offsetWidth: number };
const els = new Map<string, El>();
const stand = (key: string): El => {
  let e = els.get(key);
  if (!e) { e = { style: { setProperty(this: Record<string, unknown>, k: string, v: string) { this[k] = v; } } as never, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getTotalLength: () => 30, textContent: key === "d" ? "Uploaded" : "", offsetWidth: 100 }; els.set(key, e); }
  return e;
};
const zoneStyle: Record<string, string> = {};
const finder = { style: { setProperty: (k: string, v: string) => { zoneStyle[k] = v; } }, querySelector: (sel: string) => stand(/-([a-z0-9]+)"\]$/i.exec(sel)![1]), getBoundingClientRect: () => ({ width: 400 }), ownerDocument: { defaultView: null } } as never;
const stage = createStage({ zone: finder, svg: finder, uid: "t" }, { manual: true });
ok("the stage can be drawn at rest", (() => { stage.at(0); return !!stand("ring").attrs.d && stand("a").style.opacity === "1" && stand("b").style.opacity === "0"; })());
stage.setClock(() => 0); stage.over(-128); stage.at(F * 8);
ok("a file held over: the other words, the dashes and the green appear", stand("b").style.opacity === "1" && stand("a").style.opacity === "0" && stand("dash").style.opacity === "1" && /color-mix\(in srgb, var\(--dup-fill\) 0%/.test(zoneStyle["--dup-fill-now"] ?? ""));
stage.rewind(); stage.setClock(() => 0); stage.drop({ x: -154, y: -92, rot: -3, scale: 1 }); stage.begin(); stage.at(F * 30);
ok("let go: the file is inside the pill and the name is there", /translate\(-119\.5 2/.test(stand("file").attrs.transform ?? "") && stand("n").style.opacity !== "0");
stage.at(F * 40); stage.report(0.5); stage.at(F * 60);
ok("while it is sent the percentage rides above the tile", /%$/.test(stand("p").textContent) && stand("p").style.opacity === "1");
stage.setClock(() => F * 60); stage.complete(1200); stage.at(F * 60 + 3000);
ok("when it is done the green fills the pill and the word Uploaded shows with a soft edge", stand("green").style.opacity === "1" && stand("d").style.opacity === "1" && /linear-gradient/.test(String(stand("d").style.maskImage)));
ok("the finished outline is the narrow one", (() => { const d = stand("ring").attrs.d ?? ""; const xs = Array.from(d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)).map((x) => +x[1]); return Math.max(...xs) < 100 && Math.min(...xs) > -100; })());
ok("and the bubbles are out", Array.from({ length: BUBBLE_COUNT }, (_, i) => stand(`bub${i}`)).some((b) => b.attrs.opacity !== undefined && b.attrs.opacity !== "0"));
stage.rewind(); stage.setClock(() => 0); stage.drop(null); stage.begin(); stage.at(F * 40); stage.setClock(() => F * 40); stage.fail(); stage.at(F * 40 + 2000);
ok("when the job fails the pill turns red, shows the reason and gives the cloud back", stand("n").style.color === "var(--dup-red)" && stand("n").style.opacity === "1" && stand("iconsdark").style.opacity === "1");
// a QUICK job (the figure and the "done" come at once, before the tile has even started to travel): the percentage must still go away at the end, and the green must still arrive
stage.rewind(); stage.setClock(() => 0); stage.drop({ x: -154, y: -92, rot: -3, scale: 1 }); stage.begin(); stage.setClock(() => 60); stage.report(1); stage.complete(1200); stage.at(60 + 4000);
ok("a quick job: the percentage is gone at the end and the word Uploaded shows", stand("p").style.opacity === "0" && stand("d").style.opacity === "1");
// a new file while "Uploaded" still shows: settle puts the pill back to plain rest at once
stage.settle(); stage.at(60 + 4001);
ok("settle: the plain open pill again, idle word showing, no percentage, no green", stand("a").style.opacity === "1" && stand("p").style.opacity === "0" && stand("green").style.opacity === "0" && stand("d").style.opacity !== "1" || stand("d").style.visibility === "hidden");
stage.stop();


// a first line that is longer than the room is drawn smaller, never up to the round end (my request, 2026-12-29: "Drop holiday file here" touched the border)
ok("a line that fits is left at its size", labelFit(187) === 1 && labelFit(LABEL_ROOM_U) === 1);
ok("a longer line is made to fit the room (and not smaller than half)", Math.abs(labelFit(220) * 220 - LABEL_ROOM_U) < 0.01 && labelFit(2000) === 0.5);
ok("the room keeps the same gap at the round end as after the icon's divider (59 u start, 24 u clear)", LABEL_ROOM_U === 167 - 24 + 59);
ok("the pill's first lines take their size from the fit", /\.dup-t\[data-k='hint'\]\{font-size:calc\(var\(--dup-u\) \* 24\.7 \* var\(--dup-fit,1\)\)/.test(UPLOAD_PILL_CSS));
ok("the fit is measured in the pill (a layout effect on the button)", /useLayoutEffect/.test(readFileSync(new URL("./UploadPill.tsx", import.meta.url), "utf8")) && /--dup-fit/.test(readFileSync(new URL("./UploadPill.tsx", import.meta.url), "utf8")));

console.log(`upload pill: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
