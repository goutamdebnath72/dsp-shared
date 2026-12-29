// dsp-shared/src/uploadPillStage.ts
//
// THE STAGE OF THE UPLOAD PILL (my request, 2026-12-28; the upload animation of the video I was given).
// The component (UploadPill.tsx) draws the markup once; this file holds everything that moves: the numbers of the pose (REST), the drawing of a pose into the markup (draw), and the short sequences taken from the video (over, leave, drop, begin, report, complete, fail, reset).
// Times in the sequences are in ms; the video runs at 30 frames a second, so "f56" in a comment means frame 56 of the video, 1867 ms.

import { CAPSULE_HALF_H, CAPSULE_HALF_W, outlines, pathOf, type PillShape } from "./uploadPillShape";
import { EASE, Motion, between, mix } from "./uploadPillMotion";
import { BUBBLE_COUNT, BUBBLE_END, bubbleAt } from "./uploadPillBubbles";

/** Every number that moves, with its value at rest. u = pixels of the video; the pill's centre is (0, 0). */
export const REST = {
  tint: 0,        // 0..1 the green tint of the fill while a file is held over
  dash: 0,        // 0..1 the dashed outline
  dashRun: 0,     // u the dashes have marched along the outline (they march at 38 u a second while a file is held over)
  inset: 7,       // u between the white ring's outer edge and the fill
  hintA: 1,       // "Drop file to upload"
  hintB: 0,       // "Release to upload"
  tongue: 0,      // 0..1 the tongue that rises to the file
  tongueX: -137,  // its centre
  bulb: 0,        // 0..1 the round tile that carries the file
  bulbX: -115,    // its centre while it waits at the left (it travels with p once `travel` is 1)
  travel: 0,      // 1 while the tile follows the progress
  gap: 1,         // 0..1 the white gap between the two cells
  fileOp: 0,      // the page of the file, in the hand or inside the tile
  fileFull: 0,    // 0 = pale (inside the pill), 1 = full colour (in the hand)
  fileX: -115, fileY: 1, fileScale: 1, fileRot: 0,
  cloud: 1,       // the cloud in the left cell
  name: 0,        // the file name
  pct: 0,         // the percentage label
  p: 0,           // progress 0..1
  greenOp: 1,     // the green layer's opacity (it fades when the pill opens again)
  wipeX: 400,     // the green floods in from the right; its soft edge is here (400 = not started)
  glyphOp: 0,     // the white glyph in the middle (cloud, arrow, tick)
  glyphX: -125, glyphScale: 1,
  arrow: 1,       // 0..1 the arrow inside the cloud
  cloudShape: 1,  // 0..1 the cloud's outline
  tick: 0,        // 0..1 the tick being drawn
  half: CAPSULE_HALF_W, // the half width of the pill before it closes up
  close: 1,       // 1 = the pill follows the closing up of the video, 0 = it is open again (it opens when the pill is reset)
  doneOp: 1,      // the word "Uploaded" fades with this when the pill is reset
  fail: 0,        // 0..1 the red look
  end: 0,         // frames of the video since the tile arrived (video frame 112 = 0): the closing up, the word and the bubbles follow tables made from the video
};
export type Pose = typeof REST;
export type PoseKey = keyof Pose;


/** A table made from the video: [frame, value] pairs, straight lines between them, the first and last value held outside. */
export function table(rows: readonly (readonly [number, number])[], t: number): number {
  if (t <= rows[0][0]) return rows[0][1];
  for (let i = 1; i < rows.length; i++) if (t <= rows[i][0]) { const [a, b] = [rows[i - 1], rows[i]]; return a[1] + (b[1] - a[1]) * ((t - a[0]) / (b[0] - a[0])); }
  return rows[rows.length - 1][1];
}
/** The video, frames after the tile arrived (frame 112): the half width of the pill closing up (it goes under its final width and settles back), where the tick is and how big, and the front of the word "Uploaded" (in u from the pill's centre). */
export const END_HALF: [number, number][] = [[43, 167], [44, 164], [45, 149], [46, 130], [47, 112], [48, 99], [49, 90], [50, 86], [51, 85], [52, 85], [53, 87], [54, 88], [55, 90], [56, 91], [57, 91], [58, 92]];
export const END_TICK_X: [number, number][] = [[48, 0], [49, -36.5], [50, -47.5], [51, -51], [52, -53], [53, -54], [54, -54.7]];
export const END_TICK_SCALE: [number, number][] = [[44, 1.75], [45, 1.6], [46, 1.36], [47, 1.07], [48, 0.875], [49, 1.0], [50, 0.97], [51, 0.93], [52, 0.9]];
export const END_WORD_X = (e: number): number => -20 + 13.3 * (e - 50);
export const END_WORD_FROM = 49;
export const END_BUBBLES_FROM = 66;
/** The `end` pose runs on until the last bubble has faded out (the video itself stops at frame 85 of it; the bubbles go on rising and fade, my request 2026-12-29). */
export const END_FRAMES = END_BUBBLES_FROM + BUBBLE_END + 2;
/** `delta` = half of how much wider (or narrower) the word is than "Uploaded" is in the video: the finished pill follows the word. */
export const halfOf = (v: Pose, delta = 0): number => (v.end >= 43 ? mix(v.half, table(END_HALF, v.end) + delta * between(v.end, 44, 58), v.close) : v.half);
/** The word "Uploaded" as wide as it is in the video, in u (measured in the browser). */
export const DONE_TEXT_W = 100;

/** Where the dashes stand when they begin to march (set by comparing with the video). */
export const DASH_PHASE = 0.5;
export const DASH_SPEED = 36; // u a second, the dashes march all the time (the video's phase is the same on both hovers)
export const DASH_PERIOD = 10.65;

export const FIRST_CELL_X = -125; // the cloud in the left cell
export const BULB_START_X = -119.5;
export const BULB_END_X = 118;    // where the tile ends when the file is 100% sent
const GAP_X = -83.5;              // the middle of the white gap between the two cells

/** The outline that belongs to a pose. */
export function shapeOf(v: Pose, delta = 0): PillShape {
  const bulbs: PillShape["bulbs"] = [];
  if (v.tongue > 0.001) bulbs.push({ cx: v.tongueX, top: -CAPSULE_HALF_H - 13 * v.tongue, bottom: 0, hw: 28, r: 22 });
  if (v.bulb > 0.001) {
    const g = v.bulb;
    bulbs.push({ cx: bulbX(v), top: -CAPSULE_HALF_H - 16 * g, bottom: CAPSULE_HALF_H + 16 * g, hw: mix(30, 55, g), r: mix(14, 42, g) });
  }
  return { hw: halfOf(v, delta), hh: CAPSULE_HALF_H, bulbs, k: v.bulb > 0.001 ? mix(14, 36, v.bulb) : 14 };
}
export const bulbX = (v: Pose): number => (v.travel ? mix(BULB_START_X, BULB_END_X, v.p) : v.bulbX);

/** The pieces of the markup the stage writes into. */
export interface StageParts {
  zone: HTMLElement; svg: SVGSVGElement; uid: string;
}

export interface Stage {
  motion: Motion<PoseKey>;
  draw(): void;
  over(x: number): void;
  leave(): void;
  drop(from: { x: number; y: number; rot?: number; scale?: number } | null): void;
  begin(): void;
  report(f: number): void;
  /** Returns how many ms from now until everything has finished (the last bubble gone). */
  complete(minCrossMs: number): number;
  fail(): void;
  reset(): void;
  /** At once, without any movement: every number back to rest (the pill is plain and open again). Used when a new file comes while the last result is still shown. */
  settle(): void;
  stop(): void;
  /** Move the clock to `ms` and draw (tests and the comparison with the video). */
  at(ms: number): void;
  /** For the tests: the clock the moves are timed with. */
  setClock(read: () => number): void;
  /** Back to the resting pill at once (nothing waits, nothing moves). */
  rewind(): void;
}

export function createStage(parts: StageParts, opts: { calm?: boolean; manual?: boolean } = {}): Stage {
  const { zone, svg, uid } = parts;
  const q = <T extends SVGElement = SVGElement>(k: string) => svg.querySelector<T>(`[data-id="${uid}-${k}"]`)!;
  const t = (k: string) => zone.querySelector<HTMLElement>(`[data-id="${uid}-${k}"]`)!;
  const el = {
    ring: q("ring"), inset: q("inset"), dash: q("dash"),
    merged: q("merged"), cl: q("cl"), cr: q("cr"), green: q("green"), wgrad: q("wgrad"), wigrad: q("wigrad"),
    flare: q("flare"), bub: Array.from({ length: BUBBLE_COUNT }, (_, i) => q(`bub${i}`)),
    file: q("file"), shadow: q("pgshadow"), badge: q("badge"), cloudL: q("cloudL"),
    iconsdark: q("iconsdark"), glyph: q("glyph"), glyphcloud: q("glyphcloud"), glypharrow: q("glypharrow"), tick: q<SVGPathElement>("tick"), bubbles: q("bubbles"),
    a: t("a"), b: t("b"), n: t("n"), p: t("p"), d: t("d"),
  };
  const view = zone.ownerDocument.defaultView;
  const slimOf = (): number => { const n = parseFloat(view?.getComputedStyle?.(zone as Element).getPropertyValue("--dup-slim") ?? ""); return n > 0 && n <= 1 ? n : 1; };
  const motion = new Motion<PoseKey>(REST);
  const tickLen = el.tick.getTotalLength?.() || 30;
  el.tick.style.strokeDasharray = String(tickLen);
  let raf = 0;
  let read: () => number = () => (view?.performance.now() ?? 0);
  let lastShape = "";
  let lastPaths = { outer: "", inner: "" };
  const minSendMs = 1200;
  const jump0 = (k: PoseKey, v: number) => { motion.step(read()); motion.set(k, v); };

  // the finished pill is as wide as its word: measure the word (in u) and keep half of the difference to the word of the video
  let delta = 0, measured = "";
  const measure = () => {
    const text = el.d.textContent ?? "";
    if (text === measured) return;
    measured = text;
    const box = svg.getBoundingClientRect();
    const unit = box.width / 400;
    delta = unit > 0 && el.d.offsetWidth > 0 ? (el.d.offsetWidth / unit - DONE_TEXT_W) / 2 : 0;
    lastShape = "";
  };

  const draw = () => {
    const v = motion.values;
    if (v.end >= 43) measure();
    const shape = shapeOf(v, delta);
    // a theme may slim the ring and the gap between the cells (--dup-slim, 1 = as in the video)
    const slim = slimOf();
    const inset = v.inset * slim;
    const key = JSON.stringify([shape, inset]);
    if (key !== lastShape) {
      lastShape = key;
      const [outer, inner] = outlines(shape, [0, -inset], 2);
      lastPaths = { outer: pathOf(outer), inner: pathOf(inner) };
      el.ring.setAttribute("d", lastPaths.outer);
      el.inset.setAttribute("d", lastPaths.inner);
      el.dash.setAttribute("d", lastPaths.inner);
    }
    el.dash.style.opacity = String(v.dash);
    el.dash.style.strokeDashoffset = String((DASH_PHASE - v.dashRun).toFixed(2));
    const base = v.fail > 0.001 ? `color-mix(in srgb, var(--dup-red-fill) ${v.fail * 100}%, var(--dup-fill))` : "var(--dup-fill)";
    zone.style.setProperty("--dup-fill-now", `color-mix(in srgb, ${base} ${(1 - v.tint) * 100}%, var(--dup-fill-over))`);
    const gh = 3.8 * v.gap * slim;
    el.cl.setAttribute("width", String(300 + GAP_X - gh));
    el.cr.setAttribute("x", String(GAP_X + gh));
    el.cr.setAttribute("width", String(300 - GAP_X - gh));
    // the four corners where the two cells meet the gap are rounded (r = 4 u), like the cells of the video
    const yt = CAPSULE_HALF_H - inset, r4 = 5, xl = GAP_X - gh, xr = GAP_X + gh;
    el.flare.setAttribute("d", v.gap > 0.001 ? `M${xl - r4} ${-yt}A${r4} ${r4} 0 0 1 ${xl} ${-yt + r4}V${-yt - 2}H${xl - r4}ZM${xr + r4} ${-yt}A${r4} ${r4} 0 0 0 ${xr} ${-yt + r4}V${-yt - 2}H${xr + r4}ZM${xl - r4} ${yt}A${r4} ${r4} 0 0 0 ${xl} ${yt - r4}V${yt + 2}H${xl - r4}ZM${xr + r4} ${yt}A${r4} ${r4} 0 0 1 ${xr} ${yt - r4}V${yt + 2}H${xr + r4}Z` : "");
    el.flare.style.opacity = String(v.gap);
    el.merged.style.opacity = String(1 - v.gap);
    el.cl.style.opacity = el.cr.style.opacity = v.gap > 0.001 ? "1" : "0";
    // the green flood: its soft edge is 14 u wide
    for (const g of [el.wgrad, el.wigrad]) { g.setAttribute("x1", String(v.wipeX)); g.setAttribute("x2", String(v.wipeX + 14)); }
    el.green.style.opacity = v.wipeX < 400 ? String(v.greenOp) : "0";
    // words
    const show = (e: HTMLElement, op: number) => { e.style.opacity = String(op); e.style.visibility = op < 0.01 ? "hidden" : "visible"; };
    const ink = `color-mix(in srgb, var(--dup-ink-over) ${v.tint * 100}%, var(--dup-ink))`;
    show(el.a, v.hintA); show(el.b, v.hintB);
    el.a.style.color = el.b.style.color = ink;
    const bx = bulbX(v);
    show(el.n, v.name * (v.travel ? 1 - between(v.p, 0.78, 0.99) : 1));
    el.n.style.color = v.fail > 0.5 ? "var(--dup-red)" : "var(--dup-ink)";
    // the cloud in the left cell shows again once the tile has left it
    const cloud = v.travel ? between(v.p, 0.06, 0.14) * (1 - v.glyphOp) : v.cloud;
    el.iconsdark.style.opacity = String(cloud * (1 - 0.4 * v.tint));
    el.cloudL.setAttribute("transform", `translate(${FIRST_CELL_X} 0)`);
    // the page of the file
    el.file.setAttribute("transform", `translate(${v.travel ? bx : v.fileX} ${v.fileY}) rotate(${v.fileRot}) scale(${v.fileScale})`);
    el.file.style.opacity = String(v.fileOp * (0.4 + 0.6 * v.fileFull));
    el.shadow.setAttribute("flood-opacity", String(0.16 * v.fileFull));
    el.badge.style.fill = `color-mix(in srgb, var(--dup-badge) ${v.fileFull * 100}%, var(--dup-ghost-badge))`;
    // the percentage rides above the tile
    el.p.textContent = `${Math.round(v.p * 100)}%`;
    el.p.style.setProperty("--dup-px", String(bx));
    show(el.p, v.pct);
    const warm = between(v.p, 0.6, 0.68), green = v.p >= 0.999 ? 1 : 0;
    el.p.style.color = green ? "var(--dup-pct-green)" : `color-mix(in srgb, var(--dup-pct-warm) ${warm * 100}%, var(--dup-pct))`;
    // the white glyph (cloud, arrow, tick)
    el.glyph.setAttribute("transform", `translate(${v.end >= 48 ? table(END_TICK_X, v.end) - delta * between(v.end, 48, 54) : v.glyphX} 0) scale(${v.end >= 44 ? table(END_TICK_SCALE, v.end) : v.glyphScale})`);
    el.glyph.style.opacity = String(v.glyphOp);
    el.glypharrow.style.opacity = String(v.arrow);
    el.glyphcloud.style.opacity = String(v.cloudShape);
    el.glyphcloud.setAttribute("transform", `scale(${0.25 + 0.75 * v.cloudShape})`);
    // the tick is drawn thick while it is big and thin (1.25 u) once it has shrunk beside the word
    const tickScale = v.end >= 44 ? table(END_TICK_SCALE, v.end) : v.glyphScale;
    el.tick.style.strokeWidth = String((1.9 + (1.25 / tickScale - 1.9) * between(v.end, 47, 52)).toFixed(3));
    el.tick.style.strokeDashoffset = String(tickLen * (1 - v.tick));
    el.tick.style.opacity = v.tick > 0.001 ? "1" : "0";
    // the bubbles (time in frames of the video since they began)
    el.bub.forEach((c, i) => {
      const b = v.end > END_BUBBLES_FROM ? bubbleAt(i, v.end - END_BUBBLES_FROM) : null;
      if (!b) { c.setAttribute("opacity", "0"); return; }
      c.setAttribute("cx", String(b.x + delta)); c.setAttribute("cy", String(b.y)); c.setAttribute("r", String(b.d / 2 - 0.7)); c.setAttribute("stroke-width", "1.4"); c.setAttribute("opacity", String(b.o));
    });
    // the word is wiped in from the left with a soft edge, 14 u wide (the edge runs at 13.3 u a frame, as on the video)
    show(el.d, (v.end >= END_WORD_FROM ? 1 : 0) * v.doneOp);
    if (v.end >= END_WORD_FROM) {
      const x = END_WORD_X(v.end) + 37.5;
      const m = `linear-gradient(90deg,#000 calc(var(--dup-u) * ${(x - 7).toFixed(2)}),transparent calc(var(--dup-u) * ${(x + 7).toFixed(2)}))`;
      el.d.style.maskImage = m; el.d.style.setProperty("-webkit-mask-image", m);
      el.d.style.setProperty("--dup-dx", String(-delta));
    }
  };

  const calm = !!opts.calm;
  const dur = (ms: number) => (calm ? Math.min(ms, 60) : ms);
  const go = (k: PoseKey, to: number, ms: number, ease = EASE.inOut, delay = 0) => { motion.step(read()); motion.go(k, to, dur(ms), ease, calm ? 0 : delay); kick(); };
  const jump = (k: PoseKey, v: number) => { motion.step(read()); motion.set(k, v); };
  const loop = () => { raf = 0; const busy = motion.step(read()); draw(); if (busy && view) raf = view.requestAnimationFrame(loop); };
  const kick = () => { if (!raf && view) raf = view.requestAnimationFrame(loop); };

  const F = 1000 / 30; // one frame of the video, in ms
  const TRAVEL_AFTER = 20 * F; // the tile sets off 20 frames after the drop (f56 to f76)
  let dropAt = 0, reported = false, autoTimer: ReturnType<typeof setTimeout> | undefined;
  type Step = [at: number, key: PoseKey, to: number, ms: number, ease?: (t: number) => number];
  const play = (steps: Step[], base = 0) => { for (const [at, k, to, ms, ease] of steps) go(k, to, ms, ease ?? EASE.inOut, base + at); };

  const stage: Stage = {
    motion, draw,
    setClock(r) { read = r; },
    rewind() { if (autoTimer) clearTimeout(autoTimer); motion.stop(); for (const k of Object.keys(REST) as PoseKey[]) motion.set(k, REST[k]); dropAt = 0; reported = false; lastShape = ""; draw(); },
    at(ms) { read = () => ms; motion.step(ms); draw(); },
    stop() { if (raf && view) view.cancelAnimationFrame(raf); raf = 0; if (autoTimer) clearTimeout(autoTimer); motion.stop(); },

    // a file is held over the pill (f16 to f22): green, dashed, the other words, and the tongue reaches up
    over(x) {
      const now = DASH_SPEED * read() / 1000;
      jump("dashRun", now); go("dashRun", now + DASH_SPEED * 20, 20000, EASE.linear);
      go("tint", 1, 100); go("dash", 1, 110); go("inset", 3.5, 110); go("hintA", 0, 130, EASE.linear); go("hintB", 1, 120, EASE.linear, 60);
      go("tongue", 1, 200, EASE.out, 40);
      go("tongueX", Math.max(-138, Math.min(138, x)), 140, EASE.out);
    },
    // it is taken away again (f29 to f37)
    leave() { go("dashRun", motion.values.dashRun + DASH_SPEED * 0.3, 300, EASE.linear); go("tint", 0, 270); go("dash", 0, 200); go("inset", 7, 200); go("hintB", 0, 120); go("hintA", 1, 170, EASE.inOut, 90); go("tongue", 0, 220); },

    // let go (f56 to f76): the page drops into the tongue, the tongue swells into the round tile, the gap closes, the green fades to grey, the name comes
    drop(from) {
      dropAt = read(); reported = false;
      const fx = from ? Math.max(-200, Math.min(200, from.x)) : BULB_START_X;
      const fy = from ? Math.max(-110, Math.min(-20, from.y)) : -10;
      motion.stop();
      for (const [k, v] of Object.entries({ travel: 0, p: 0, wipeX: 400, greenOp: 1, fail: 0, half: CAPSULE_HALF_W, glyphOp: 0, tick: 0, pct: 0, name: 0, end: 0, close: 1, doneOp: 1, glyphScale: 1, glyphX: FIRST_CELL_X, arrow: 1, cloudShape: 1, bulbX: BULB_START_X, fileOp: 1, fileFull: from ? 1 : 0.5, fileScale: from ? (from.scale ?? 1) : 0.6, fileX: fx, fileY: fy, fileRot: from?.rot ?? 0 }) as [PoseKey, number][]) motion.set(k, v);
      if (!from) { motion.set("tongue", 0); motion.set("hintB", 0); }
      play([
        [0, "fileX", BULB_START_X, 205, EASE.quadOut], [0, "fileY", 2, 205, EASE.quadOut], [0, "fileScale", 1, 205, EASE.quadOut], [0, "fileRot", 0, 100], [0, "fileFull", 0, 70],
        [0, "dash", 0, 70], [60, "inset", 7, 260, EASE.out],
        [60, "tongue", 0, 230, EASE.out], [60, "bulb", 1, 230, EASE.out], [60, "gap", 0, 230, EASE.out],
        [60, "hintB", 0, 250], [0, "hintA", 0, 120], [60, "tint", 0, 400],
        [60, "cloud", 0, 130],
        [14 * F, "name", 1, 200],
        [TRAVEL_AFTER, "pct", 1, 150],
        [TRAVEL_AFTER, "travel", 1, 0],
      ]);
    },

    // the file is being sent: with no figures from the job the tile creeps towards 92 % (and takes the last bit when the job says it is done)
    begin() {
      if (autoTimer) clearTimeout(autoTimer);
      if (opts.manual) return;
      autoTimer = setTimeout(() => { if (!reported) { motion.step(read()); motion.go("p", 0.92, dur(minSendMs), EASE.out); kick(); } }, TRAVEL_AFTER + 150);
    },
    report(f) {
      reported = true;
      motion.step(read()); motion.cancel("p");
      go("p", Math.min(0.995, f), 220, EASE.out, Math.max(0, dropAt + TRAVEL_AFTER - read()));
    },

    // the job is done (f112 on): the tile arrives, the green floods in, the cloud becomes a tick, the pill closes up to "Uploaded", bubbles rise
    complete(minCrossMs) {
      if (autoTimer) clearTimeout(autoTimer);
      const now = read();
      const start = Math.max(now, dropAt + TRAVEL_AFTER);
      const arrive = Math.max(now + 250, dropAt + TRAVEL_AFTER + minCrossMs);
      motion.step(now); motion.cancel("p");
      go("p", 1, Math.max(200, arrive - start), EASE.out, Math.max(0, start - now));
      const T = arrive - now; // frame 112 of the video
      jump0("wipeX", 400);
      play([
        [0, "bulb", 0, 135], [-0.5 * F, "fileOp", 0, 100], [-2.5 * F, "wipeX", 154, 0], [-2.5 * F, "wipeX", -246, 12 * F, EASE.sweep],
        [14 * F, "glyphOp", 1, 0], [14 * F, "cloud", 0, 0], [14 * F, "pct", 0, 130],
        [16 * F, "glyphX", 0, 170, EASE.out], [16 * F, "glyphScale", 1.75, 170, EASE.out],
        [24 * F, "arrow", 0, 133], [28 * F, "cloudShape", 0, 133], [32 * F, "tick", 1, 133],
        [-0.5 * F, "end", END_FRAMES, END_FRAMES * F, EASE.linear],
      ], T);
      return T + (END_FRAMES - 0.5) * F;
    },
    fail() {
      if (autoTimer) clearTimeout(autoTimer);
      motion.step(read()); motion.cancel("p");
      play([[0, "fail", 1, 250], [0, "bulb", 0, 220], [0, "pct", 0, 150], [0, "name", 1, 200], [150, "cloud", 1, 250], [0, "fileOp", 0, 150], [60, "gap", 1, 230, EASE.out], [0, "travel", 0, 0]]);
    },
    settle() {
      if (autoTimer) clearTimeout(autoTimer);
      motion.step(read()); motion.stop();
      for (const [k, v] of Object.entries(REST) as [PoseKey, number][]) if (k !== "dashRun") motion.set(k, v);
      reported = false;
      kick();
    },
    reset() {
      if (autoTimer) clearTimeout(autoTimer);
      play([
        [0, "doneOp", 0, 200], [0, "glyphOp", 0, 200], [0, "close", 0, 350], [0, "greenOp", 0, 350], [0, "fail", 0, 250], [0, "name", 0, 150],
        [150, "hintA", 1, 300], [150, "cloud", 1, 250],
      ]);
      motion.cancel("end");
      go("wipeX", 400, 0, EASE.linear, 360); go("greenOp", 1, 0, EASE.linear, 360); go("end", 0, 0, EASE.linear, 360); go("close", 1, 0, EASE.linear, 360); go("doneOp", 1, 0, EASE.linear, 360);
      for (const k of ["tick", "p", "pct", "gap"] as PoseKey[]) void k;
      go("gap", 1, 0, EASE.linear, 360); go("tick", 0, 0, EASE.linear, 360); go("p", 0, 0, EASE.linear, 360); go("travel", 0, 0, EASE.linear, 0);
    },
  };
  return stage;
}

