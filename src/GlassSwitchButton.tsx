"use client";

// src/GlassSwitchButton.tsx   (dsp-shared: the ONE copy of the glass switch; ThemeToggle.tsx shows it on ODD dates, the pixel switch on even dates, my request 2026-12-27).
//
// The light/dark switch of the owner's video (the first animation on it): a pill-shaped track and a tall glass lens that sits over one end of it, with the word on the other end. LIGHT = the lens rests on the left over a sun, the word "Light" on the
// right. DARK = the lens rests on the right over a moon with a white glow, the word "Dark" on the left. On a press the lens narrows, slides across and widens again with a small overshoot, the two words cross-fade through a blur, and the sun turns
// into the moon by a round bite that moves in from the upper right (and back).
//
// What a press does is shared with the pixel switch (themeFlip.ts). The LOOK needs no script to be right: glassThemeSwitch.css draws it from the page's own data-theme (set by the head script and by the press), so the first paint is correct with no
// flash, and a theme changed anywhere else moves the lens too. React adds only aria-checked, and one class that restarts the squash when the theme CHANGES (never when the page just opens).
// Size: one unit (--lgsw-u in the css, the height of the track) and nothing else decides it. size="md" (default: the sign-in page) or size="sm" (a header). persistTo: as in the pixel switch.
// Needs in the app: nothing new: glassThemeSwitch.css (every rule of this switch; no Tailwind class is used) is pulled in by pixelThemeSwitch.css, which each app already imports; and `html.theme-fade` in the stylesheet. Normally not imported directly: use ThemeToggle.

import * as React from "react";
import { useThemeFlip } from "./themeFlip";
import { refractionDataUri } from "./glassRefraction";

/** The eight rays of the sun: where each one points, in degrees. */
const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

export default function GlassSwitchButton({ className, persistTo, size = "md" }: { className?: string; persistTo?: string; size?: "md" | "sm" }) {
  const { dark, changes, flip } = useThemeFlip(persistTo);
  // two copies of the same keyframes, used in turn, so that every change starts the squash again from its beginning
  const go = changes === 0 ? "" : changes % 2 ? " lgsw-go-a" : " lgsw-go-b";
  const uid = React.useId().replace(/:/g, "");
  const mask = `lgsw-cut-${uid}`;
  const bend = `lgsw-bend-${uid}`;

  // The bending of what lies under the lens (the straight track edge curls outwards near the rim of the lens, as in the video) is a backdrop filter with an SVG displacement map. Only Chromium browsers (Chrome, Edge) can use an
  // SVG filter as a backdrop filter; in the others the lens is simply clear glass with the same rim, which is why this is switched on here, after the page has opened, and not in the css.
  const [bends, setBends] = React.useState(false);
  const mapRef = React.useRef<SVGFEImageElement>(null);
  React.useEffect(() => {
    const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands;
    const chromium = brands ? brands.some((b) => b.brand === "Chromium") : /\bChrome\//.test(navigator.userAgent);
    const uri = chromium ? refractionDataUri() : "";
    if (!uri || !mapRef.current) return;
    mapRef.current.setAttribute("href", uri);
    setBends(true);
  }, []);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title="Switch theme"
      onClick={flip}
      className={`lgsw${size === "sm" ? " lgsw-sm" : ""}${bends ? " lgsw-bends" : ""}${go}${className ? ` ${className}` : ""}`}
      style={bends ? ({ "--lgsw-bend": `url(#${bend})` } as React.CSSProperties) : undefined}
    >
      <svg width="0" height="0" className="lgsw-defs" aria-hidden="true" focusable="false">
        <filter id={bend} x="0" y="0" width="1" height="1" filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
          <feImage ref={mapRef} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale="0.42" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <span className="lgsw-track" />
      <span className="lgsw-word lgsw-word-dark" aria-hidden="true">Dark</span>
      <span className="lgsw-word lgsw-word-light" aria-hidden="true">Light</span>
      <span className="lgsw-lens">
        <span className="lgsw-glass" />
        <svg viewBox="-50 -50 100 100" className="lgsw-icon" aria-hidden="true" focusable="false">
          <defs>
            <mask id={mask} maskUnits="userSpaceOnUse" x="-50" y="-50" width="100" height="100">
              <rect x="-50" y="-50" width="100" height="100" fill="#fff" />
              <circle r="23.6" fill="#000" className="lgsw-bite" />
            </mask>
          </defs>
          <g className="lgsw-rays">
            {RAY_ANGLES.map((a) => (
              <line key={a} x1="0" y1="-22" x2="0" y2="-32.5" transform={`rotate(${a})`} />
            ))}
          </g>
          <circle r="27" className="lgsw-core" mask={`url(#${mask})`} />
        </svg>
      </span>
    </button>
  );
}
