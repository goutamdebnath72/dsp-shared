"use client";

// src/PixelSwitchButton.tsx   (dsp-shared: the ONE copy of the pixel switch; ThemeToggle.tsx shows it on EVEN dates, the glass switch on odd dates, my request 2026-12-27).
//
// The pixel light/dark switch (it was THE switch of both apps until 2026-12-27): a pill with a knob. DARK = the knob rests on the left, carries a pixel moon and a star, and glows blue-white along its lower left edge.
// LIGHT = the knob rests on the right, carries a pixel sun, and glows amber along its right edge. On a press the knob slides across, the old picture breaks into loose pixels that drift away and the new picture's pixels fly in and settle
// (chosen by the owner 2026-12-11 from a video of a "pixel switch"; it replaced the plain sun/moon button).
//
// What a press does: it flips the theme at once (the colours fade by `html.theme-fade` in each app) and keeps the choice in the cookie that both apps read (THEME_COOKIE), so the next page, also the sign-in page, opens in the same theme; that part is
// shared with the glass switch in themeFlip.ts. The LOOK needs no script to be right: pixelThemeSwitch.css draws it from the page's own data-theme (the attribute the head script and this button set), so the first paint is correct with no flash, and a theme changed anywhere else
// moves the knob too. React only keeps aria-checked true for a screen reader.
// Size: one unit (--u in the css) and nothing else decides it. size="md" (default, 7 x 3.5 rem: the sign-in page) or size="sm" (5.6 x 2.8 rem: a header, where the old button was 2.75 rem).
// persistTo: an address that remembers the choice for the signed-in person (ESS: "/api/theme" keeps it in the employee's own row, so it follows them to another browser). Leave it out where nobody is signed in or nothing is kept.
// Needs in the app: `@import` of dsp-shared/src/pixelThemeSwitch.css in its stylesheet (it holds every rule of this switch; no Tailwind class is used), and `html.theme-fade` in the stylesheet. Normally not imported directly: use ThemeToggle.

import * as React from "react";
import { useThemeFlip } from "./themeFlip";
import { MOON, PIXEL_GRID, SUN, SUN_SHIFT, scatterOf, type Pix } from "./pixelThemeSwitch";

/** Each square is a little over one pixel wide so neighbours touch; the css shrinks them into a thin gap on a sharp screen (pixelThemeSwitch.css). */
function Pixels({ list, salt, className, shift = 0 }: { list: readonly Pix[]; salt: number; className: string; shift?: number }) {
  return (
    <g className={className} transform={shift ? `translate(${shift} ${shift})` : undefined}>
      {list.map((p, i) => {
        const s = scatterOf(i, salt);
        return (
          <rect
            key={i}
            x={p.x - 0.03}
            y={p.y - 0.03}
            width={1.06}
            height={1.06}
            className={`pxsw-px pxsw-${p.tone}`}
            style={{ "--pxsw-dx": s.dx.toFixed(2), "--pxsw-dy": s.dy.toFixed(2), "--pxsw-d": `${s.delay.toFixed(3)}s` } as React.CSSProperties}
          />
        );
      })}
    </g>
  );
}

export default function PixelSwitchButton({ className, persistTo, size = "md" }: { className?: string; persistTo?: string; size?: "md" | "sm" }) {
  // `dark` is only for the screen reader's "on / off"; every look comes from the page's data-theme through the css.
  const { dark, flip } = useThemeFlip(persistTo);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title="Switch theme"
      onClick={flip}
      className={`pxsw${size === "sm" ? " pxsw-sm" : ""}${className ? ` ${className}` : ""}`}
    >
      <span className="pxsw-knob">
        <i className="pxsw-halo pxsw-halo-dark" />
        <i className="pxsw-halo pxsw-halo-light" />
        <i className="pxsw-ring pxsw-ring-dark" />
        <i className="pxsw-ring pxsw-ring-light" />
        <i className="pxsw-face pxsw-face-dark" />
        <i className="pxsw-face pxsw-face-light" />
        <svg viewBox={`0 0 ${PIXEL_GRID} ${PIXEL_GRID}`} className="pxsw-art" aria-hidden="true" focusable="false">
          <Pixels list={MOON} salt={3} className="pxsw-moon" />
          <Pixels list={SUN} salt={11} className="pxsw-sun" shift={SUN_SHIFT} />
        </svg>
      </span>
    </button>
  );
}
