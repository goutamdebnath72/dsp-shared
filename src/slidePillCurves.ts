// src/slidePillCurves.ts
//
// THE MOTION OF "SLOW-MO · CONTINUITY" (my request, 2026-12-28, from the video "slide with bounce effect.mp4", round 5, the tab bar): when another item of a row is chosen, one coloured pill does not jump or fade, it LEAVES the old item and ARRIVES at the new one.
// I measured the pill's left edge and right edge on every frame of the video (30 frames a second) while it went from the Home item to the Heart item, and wrote each edge as a fraction of the way it has to go (0 = where it started, 1 = where it ends):
// the edge in front (the right edge when the pill goes right) runs away first and flies 20% past the target, the edge behind starts about three frames later and follows, so the pill is stretched to twice its width in mid air, then it is squeezed, bounces back 3% short, and creeps in the last hair ("magnetic").
// A move to the left is the same motion mirrored (I checked it: the left edge in front reaches 1.17 and more, the right edge behind 0.97 then 1.0).
// The video shows this motion in slow motion (about 2.4 times slower than real: the same move at the start of the video, played at its own speed, settles in about 0.85 s). The numbers below are the SLOW video, one value for each video frame; SLIDE_PACE says how much of the video's time is used.
// Exports: SLIDE_LEAD, SLIDE_TRAIL (60 steps of one video frame each), SLIDE_FRAMES, SLIDE_VIDEO_SECONDS, SLIDE_PACE, SLIDE_MAX_PAST, pastScale(), scalePast(), linearEasing().

/** The edge in front: 0 at the start, 1.2 at its highest, 1 at the end. One value per video frame (1/30 s), 61 values for 60 frames. */
export const SLIDE_LEAD: readonly number[] = [0.0, 0.037, 0.108, 0.214, 0.331, 0.447, 0.559, 0.664, 0.762, 0.853, 0.935, 1.005, 1.064, 1.111, 1.147, 1.172, 1.19, 1.199, 1.201, 1.198, 1.189, 1.177, 1.165, 1.159, 1.157, 1.154, 1.147, 1.14, 1.13, 1.117, 1.103, 1.089, 1.072, 1.056, 1.043, 1.031, 1.02, 1.008, 0.997, 0.987, 0.98, 0.977, 0.973, 0.97, 0.971, 0.974, 0.977, 0.979, 0.981, 0.983, 0.986, 0.99, 0.992, 0.994, 0.998, 1.0, 1.0, 1.0, 1.0, 1.0, 1];
/** The edge behind: starts about three frames late and follows with a smaller overshoot (1.15). */
export const SLIDE_TRAIL: readonly number[] = [0.0, -0.005, -0.011, -0.011, 0.008, 0.05, 0.109, 0.181, 0.268, 0.36, 0.452, 0.546, 0.64, 0.726, 0.804, 0.875, 0.94, 0.997, 1.044, 1.081, 1.11, 1.133, 1.149, 1.147, 1.129, 1.111, 1.094, 1.076, 1.059, 1.042, 1.026, 1.012, 1.0, 0.99, 0.983, 0.977, 0.971, 0.966, 0.964, 0.964, 0.965, 0.967, 0.969, 0.971, 0.972, 0.972, 0.972, 0.972, 0.974, 0.978, 0.98, 0.981, 0.983, 0.985, 0.987, 0.988, 0.99, 0.994, 0.996, 0.997, 1];

/**
 * HOW FAR IT MAY FLY PAST, AT MOST (my request, 2026-12-28, after a jump over six items flew far beyond the row): the video only ever moves the pill two items (about 250 px), where the edge in front flies 51 px past the target, 0.48 to 0.50 of the pill's own width (I measured both moves to the right: 51 px and 51 px on a pill 103 and 106 px wide; the edge behind 38 and 39 px, 0.37 of the width).
 * The curves above are fractions of the way, so a longer way would fly proportionally further. For a long way the whole fly-past is scaled down so that it never exceeds what the video shows: scale = min(1, SLIDE_MAX_PAST × pill width / (SLIDE_LEAD_PEAK − 1) / way).
 */
export const SLIDE_MAX_PAST = 0.5;
export const SLIDE_LEAD_PEAK = Math.max(...SLIDE_LEAD);

/** The same curve with everything past the target (and the small dip after it) scaled by `k` (0..1); the way up to the target is unchanged, so the curve stays continuous where it first reaches 1. */
export function scalePast(values: readonly number[], k: number): number[] {
  if (k >= 1) return [...values];
  const first = values.findIndex((v) => v >= 1);
  return values.map((v, i) => (first >= 0 && i >= first ? Math.round((1 + (v - 1) * k) * 1000) / 1000 : v));
}

/** How much of the fly-past a move of `way` rem (the distance the pill's centre travels) keeps, for a pill `width` rem wide. 1 for short moves. */
export function pastScale(way: number, width: number): number {
  const past = (SLIDE_LEAD_PEAK - 1) * Math.abs(way);
  return past <= 0 ? 1 : Math.min(1, (SLIDE_MAX_PAST * width) / past);
}

export const SLIDE_FRAMES = SLIDE_LEAD.length - 1;
/** How long the whole move takes in the video, in seconds (60 frames at 30 a second). */
export const SLIDE_VIDEO_SECONDS = SLIDE_FRAMES / 30;
/** The share of the video's time that is used: 0.42 makes the move take 0.84 s, the speed the same move has when the video plays it at its own pace; 1 gives the slow motion exactly as shown in the video. */
export const SLIDE_PACE = 0.42;

/** The curve as a CSS linear() easing: the browser draws a straight line between the values, one value for each video frame. */
export const linearEasing = (values: readonly number[]): string => `linear(${values.join(",")})`;
