// src/loginSettle.tsx   (dsp-shared)
//
// THE SLIGHT SETTLE OF A SIGN-IN PAGE WHEN IT ARRIVES. When a sign-in page opens (typed address, redirect, or the reload after a sign-out), its parts do not simply appear: they land with a small, quick shake from side to side that dies away in about half a second.
// IMS's sign-in page had it by accident (the page is drawn by the browser first and its fonts arrive a moment later); this module makes it a property of the page, the same in IMS and ESS, and one place to tune:
//   <LoginSettleStyle />                      once on the page: puts the @keyframes on it (and switches the shake off for any part that carries the style, for a person who asked their system for less motion)
//   style={loginSettleStyle()}                on each part that settles (the text block, the card). No wrapper element is added, so no layout changes.
//   loginSettleStyle({ delayMs, distanceRem, durationMs })   the three figures, all optional; the defaults below are the ones both pages use.
// Sizes are in rem (the app's one scale), the shake is a transform only (nothing reflows), and it plays once: when it ends the part is exactly where its own style puts it.
// Import: import { LoginSettleStyle, loginSettleStyle } from "dsp-shared/loginSettle";

import type { CSSProperties } from "react";

export interface LoginSettleOptions {
  /** How far the part starts to the side of its place, in rem; the shake dies away from this. */
  distanceRem?: number;
  /** How long the whole shake lasts. */
  durationMs?: number;
  /** Wait before it starts (for a part that should follow another). */
  delayMs?: number;
}

export const LOGIN_SETTLE_DEFAULTS = { distanceRem: 0.3, durationMs: 560, delayMs: 0 } as const;
export const LOGIN_SETTLE_NAME = "dsp-login-settle";

/** The keyframes. The part starts --dsp-settle-d to the right of its place, swings to the left of it, then right again, each time by less, until it rests: a shake from side to side only (no up and down, so nothing seems to drop or lift). */
export const LOGIN_SETTLE_CSS = `
@keyframes ${LOGIN_SETTLE_NAME} {
  0%   { transform: translate3d(var(--dsp-settle-d), 0, 0); }
  22%  { transform: translate3d(calc(var(--dsp-settle-d) * -0.8), 0, 0); }
  44%  { transform: translate3d(calc(var(--dsp-settle-d) * 0.55), 0, 0); }
  64%  { transform: translate3d(calc(var(--dsp-settle-d) * -0.3), 0, 0); }
  82%  { transform: translate3d(calc(var(--dsp-settle-d) * 0.12), 0, 0); }
  100% { transform: none; }
}
@media (prefers-reduced-motion: reduce) { [style*="${LOGIN_SETTLE_NAME}"] { animation: none !important; } }
`;

/** The inline style of a part that settles. */
export function loginSettleStyle(options: LoginSettleOptions = {}): CSSProperties {
  const { distanceRem, durationMs, delayMs } = { ...LOGIN_SETTLE_DEFAULTS, ...options };
  return {
    "--dsp-settle-d": `${distanceRem}rem`,
    animation: `${LOGIN_SETTLE_NAME} ${durationMs}ms ease-in-out ${delayMs}ms backwards`,
  } as CSSProperties;
}

/** Put it once on the sign-in page. */
export function LoginSettleStyle() {
  return <style data-login-settle-style dangerouslySetInnerHTML={{ __html: LOGIN_SETTLE_CSS }} />;
}
