// dsp-shared/src/uploadPillMotion.ts
//
// THE MOTION OF THE UPLOAD PILL (my request, 2026-12-28: the upload animation of the video I was given).
// One small engine: a "pose" is a bag of named numbers (how green, how high the tongue, where the tile is...). `go` moves one number to a new value over some milliseconds with an easing curve, after an optional delay; `step(now)` moves every number to where it belongs at that moment.
// The clock is handed in (not read here), so the same moves can be played at any moment: the page plays them with the real clock, the tests and my frame-by-frame comparison with the video play them at exact times.

export type Ease = (t: number) => number;

/** The same curve as CSS cubic-bezier(x1, y1, x2, y2). */
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = sx(t) - x; if (Math.abs(e) < 1e-5) return sy(t); const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= e / d; }
    let lo = 0, hi = 1; t = x;
    for (let i = 0; i < 24; i++) { const e = sx(t); if (Math.abs(e - x) < 1e-5) break; if (e < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return sy(t);
  };
}

/** An easing made of points taken from the video: [x, y] pairs from (0, 0) to (1, 1), straight lines between them. */
export function curve(points: readonly (readonly [number, number])[]): Ease {
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let i = 1;
    while (i < points.length - 1 && points[i][0] < t) i++;
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    return y0 + (y1 - y0) * ((t - x0) / (x1 - x0 || 1));
  };
}

export const EASE = {
  linear: ((t) => t) as Ease,
  /** the file dropping into the pill: 1 - (1 - t)^2 (measured on the video) */
  quadOut: ((t) => 1 - (1 - t) * (1 - t)) as Ease,
  out: bezier(0.2, 0.7, 0.2, 1),
  inOut: bezier(0.45, 0, 0.25, 1),
  in: bezier(0.5, 0, 0.9, 0.6),
  /** the green sweep: where its soft edge is on every frame of the video (400 u in 12 frames, it starts slowly and ends fast) */
  sweep: curve([[0, 0], [1 / 12, 1 / 400], [2 / 12, 4 / 400], [3 / 12, 11 / 400], [4 / 12, 23 / 400], [5 / 12, 42 / 400], [6 / 12, 69 / 400], [7 / 12, 107 / 400], [8 / 12, 155 / 400], [9 / 12, 216 / 400], [10 / 12, 247 / 400], [11 / 12, 307 / 400], [1, 1]]),
};

interface Track { from: number; to: number; start: number; dur: number; ease: Ease }

export class Motion<K extends string = string> {
  readonly values: Record<K, number>;
  private tracks = new Map<K, Track>();
  private pending: { at: number; key: K; to: number; dur: number; ease: Ease }[] = [];
  private clock = 0;

  constructor(initial: Record<K, number>) { this.values = { ...initial }; }

  /** Put a number straight at a value (no movement). */
  set(key: K, value: number): void { this.tracks.delete(key); this.values[key] = value; }

  /** Move a number to `to` over `ms`, starting `delay` ms from the last clock reading. */
  go(key: K, to: number, ms: number, ease: Ease = EASE.inOut, delay = 0): void {
    if (delay > 0) { this.pending.push({ at: this.clock + delay, key, to, dur: ms, ease }); return; }
    this.begin(key, to, ms, ease, this.clock);
  }

  private begin(key: K, to: number, ms: number, ease: Ease, start: number, replace = true): void {
    // a move asked for now replaces later ones of the same number that are still waiting; a waiting move that merely falls due must NOT wipe the later ones (a quick job asks for "the percentage goes away" before "the percentage comes" has fallen due)
    if (replace) this.pending = this.pending.filter((p) => !(p.key === key && p.at >= start));
    if (ms <= 0) { this.tracks.delete(key); this.values[key] = to; return; }
    this.tracks.set(key, { from: this.values[key], to, start, dur: ms, ease });
  }

  /** Forget what is waiting or moving for one number (it stays where it is now). */
  cancel(key: K): void { this.tracks.delete(key); this.pending = this.pending.filter((p) => p.key !== key); }

  /** Forget everything that is waiting or moving (the numbers stay where they are). */
  stop(): void { this.tracks.clear(); this.pending = []; }

  get busy(): boolean { return this.tracks.size > 0 || this.pending.length > 0; }

  /** Bring every number to its place at `now` (ms); returns true while anything still moves. */
  step(now: number): boolean {
    this.clock = now;
    if (this.pending.length) {
      const due = this.pending.filter((p) => p.at <= now).sort((a, b) => a.at - b.at);
      this.pending = this.pending.filter((p) => p.at > now);
      for (const p of due) this.begin(p.key, p.to, p.dur, p.ease, p.at, false);
    }
    for (const [key, t] of this.tracks) {
      const x = (now - t.start) / t.dur;
      if (x >= 1) { this.values[key] = t.to; this.tracks.delete(key); }
      else this.values[key] = t.from + (t.to - t.from) * t.ease(Math.max(0, x));
    }
    return this.busy;
  }
}

/** Linear mix of two numbers. */
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Where inside [a, b] a number is, 0 to 1. */
export const between = (v: number, a: number, b: number): number => clamp01((v - a) / (b - a));

/** The progress figures the video shows, every 1/15 s from the moment the first "0%" appears (used to replay the video exactly, and as the example in the tests). */
export const VIDEO_PROGRESS: [number, number][] = [
  [0, 0], [2, 0], [4, 3], [6, 7], [8, 10], [10, 12], [12, 13], [14, 13], [16, 21], [18, 27], [20, 37], [22, 48], [24, 54], [26, 59], [28, 68], [30, 76], [32, 94], [34, 99], [36, 100],
];
