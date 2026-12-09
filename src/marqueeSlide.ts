// src/marqueeSlide.ts   (dsp-shared; pure, no browser)
//
// WHEN A MENU LABEL ROTATES, AND HOW FAST (used by HoverMarquee.tsx).
//   marqueeOverflows  does the text not fit its box? A label that fits (or is over by a rounding error only) does not rotate.
//   marqueeDurationMs the time of ONE turn: the text's own width plus the gap before its next copy, at a steady, quick reading speed (never so quick that it blurs, never so slow that it drags)
export const MARQUEE_TOLERANCE_PX = 1; // a box is measured in whole pixels, a text in fractions: an overflow this small is rounding, not a hidden letter
export const MARQUEE_MS_PER_PX = 11; // about 90 px a second
export const MARQUEE_MIN_MS = 900;
export const MARQUEE_MAX_MS = 6000;

export const marqueeOverflows = (textWidthPx: number, boxWidthPx: number): boolean => textWidthPx - boxWidthPx > MARQUEE_TOLERANCE_PX;

export function marqueeDurationMs(turnPx: number): number {
  if (!(turnPx > 0)) return 0;
  return Math.min(MARQUEE_MAX_MS, Math.max(MARQUEE_MIN_MS, Math.round(turnPx * MARQUEE_MS_PER_PX)));
}
