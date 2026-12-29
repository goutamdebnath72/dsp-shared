"use client";

// dsp-shared/src/UploadPillReplay.tsx
//
// THE WHOLE VIDEO, PLAYED BY THE REAL PILL (my request, 2026-12-28: the upload animation of the video I was given).
// A file is dragged by a hand towards the pill, held over it, taken away, brought back and let go (the hand turns into the arrow), the file is swallowed, sent, the pill floods green and closes up to "Uploaded" while bubbles rise.
// Nothing here is a second drawing: the file, the pill, the progress and the ending are the real UploadPill driven through its own stage (drop, report, complete); only the hand and the arrow are drawn here, because a real drag has its own picture of them.
// It is a pure function of time (`seek`), so a test or my frame by frame comparison can draw any moment of the video; the page just calls it with the clock.

import * as React from "react";
import UploadPill from "./UploadPill";
import type { Stage } from "./uploadPillStage";
import { VIDEO_PROGRESS } from "./uploadPillMotion";
import { ARROW_TRACK, FILE_TRACK, HAND_TRACK } from "./uploadPillReplayData";

const F = 1000 / 30; // one frame of the video, ms
/** The video is 197 frames; the end is held a little before it starts again. */
export const REPLAY_FRAMES = 197;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function track<T extends readonly number[]>(rows: readonly T[], f: number): number[] {
  const i = Math.max(0, Math.min(rows.length - 1, Math.floor(f)));
  const j = Math.min(rows.length - 1, i + 1);
  const t = Math.max(0, Math.min(1, f - i));
  return rows[i].map((v, k) => lerp(v, rows[j][k], t));
}

export interface UploadPillReplayHandle {
  /** Draw the video as it is `ms` milliseconds after it began. */
  seek(ms: number): void;
}

export interface UploadPillReplayProps {
  /** Play over and over (default), or once. */
  loop?: boolean;
  /** How long the last picture stays before the next round (ms). */
  holdMs?: number;
  /** Do not play by itself: the page draws moments with the handle. */
  still?: boolean;
  handle?: React.MutableRefObject<UploadPillReplayHandle | null>;
  fileName?: string;
}

export default function UploadPillReplay({ loop = true, holdMs = 1800, still, handle, fileName = "Q3-report.pdf" }: UploadPillReplayProps) {
  const stageRef = React.useRef<Stage | null>(null);
  const handRef = React.useRef<SVGGElement>(null);
  const arrowRef = React.useRef<SVGGElement>(null);

  const seek = React.useCallback((ms: number) => {
    const s = stageRef.current;
    if (!s) return;
    s.rewind();
    const ev: [number, () => void][] = [];
    const at = (frame: number, fn: () => void) => ev.push([frame * F, fn]);
    at(14.6, () => s.over(-128));
    at(29.4, () => s.leave());
    at(43.2, () => s.over(-128));
    at(55, () => { const [x, y, rot, sc] = FILE_TRACK[55]; s.drop({ x, y, rot, scale: sc }); s.begin(); });
    VIDEO_PROGRESS.forEach(([k, v], i) => { if (i > 0) at(76 + k - 2, () => { s.motion.cancel("p"); s.motion.go("p", v / 100, 2 * F, (x: number) => x, 0); }); });
    at(105, () => s.complete(1200));
    ev.sort((a, b) => a[0] - b[0]);
    for (const [time, fn] of ev) { if (time > ms) break; s.setClock(() => time); s.motion.step(time); fn(); }
    s.at(ms);
    const f = ms / F;
    // the file in the hand, before it is let go
    if (f < 55) {
      const [x, y, rot, sc] = track(FILE_TRACK, f);
      for (const [k, v] of Object.entries({ fileOp: 1, fileFull: 1, fileX: x, fileY: y, fileRot: rot, fileScale: sc }) as [keyof typeof s.motion.values, number][]) s.motion.set(k, v);
      s.draw();
    }
    const hand = handRef.current, arrow = arrowRef.current;
    if (hand) {
      if (f < 55) { const [x, y] = track(HAND_TRACK, f); hand.setAttribute("transform", `translate(${x} ${y})`); hand.style.opacity = "1"; } else hand.style.opacity = "0";
    }
    if (arrow) {
      const last = ARROW_TRACK[ARROW_TRACK.length - 1];
      if (f >= ARROW_TRACK[0][0] && f < last[0]) {
        let j = 1; while (j < ARROW_TRACK.length - 1 && ARROW_TRACK[j][0] < f) j++;
        const a = ARROW_TRACK[j - 1], b = ARROW_TRACK[j];
        const t = Math.max(0, Math.min(1, (f - a[0]) / (b[0] - a[0] || 1)));
        arrow.setAttribute("transform", `translate(${lerp(a[1], b[1], t)} ${lerp(a[2], b[2], t)})`);
        arrow.style.opacity = "1";
      } else arrow.style.opacity = "0";
    }
  }, []);

  React.useEffect(() => {
    if (handle) handle.current = { seek };
    seek(0);
    if (still) return () => { if (handle) handle.current = null; };
    let raf = 0;
    const t0 = performance.now();
    const length = REPLAY_FRAMES * F + holdMs;
    const tick = (now: number) => {
      let t = now - t0;
      if (loop) t = t % length; else t = Math.min(t, length);
      seek(Math.min(t, REPLAY_FRAMES * F + 60 * F));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); if (handle) handle.current = null; };
  }, [seek, handle, still, loop, holdMs]);

  return (
    <UploadPill look="video" manual stageRef={stageRef} sampleName={fileName} onFiles={() => undefined} aria-label="Upload animation">
      <g ref={handRef} style={{ opacity: 0 }}>
        <g transform="scale(1.08)" fill="#fff" stroke="#111" strokeWidth="1.05" strokeLinejoin="round" strokeLinecap="round">
          <path d="M-5.6 -.6C-6.3 -2.2 -5.2 -3.2 -4.2 -2.4V-4.2C-4.2 -5.4 -2.5 -5.4 -2.3 -4.2C-2.1 -5.7 .1 -5.7 .3 -4.3C.6 -5.4 2.6 -5.2 2.7 -3.9C3.3 -4.7 5.2 -4.3 5.2 -2.9V1.6C5.2 4.8 2.9 6.2 0 6.2C-3 6.2 -4.6 4.7 -5.6 1.9Z" />
          <path d="M-2.3 -4.2V-1.4M.3 -4.3V-1.4M2.7 -3.9V-1.4" fill="none" strokeWidth=".7" />
        </g>
      </g>
      <g ref={arrowRef} style={{ opacity: 0 }}>
        <path d="M.6 .9V12.4L3.4 9.8L5.5 14.2L7.5 13.3L5.4 9H9Z" fill="#111" stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" />
      </g>
    </UploadPill>
  );
}
