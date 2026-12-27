"use client";

// src/ThemeToggle.tsx   (dsp-shared: the ONE light/dark switch of every page of both apps, sign-in page and dashboard header alike; there is no other file like it).
//
// It shows one of TWO switches, by the date (my request, 2026-12-27): on an EVEN date of the month the pixel switch (PixelSwitchButton.tsx, chosen by the owner on 2026-12-11), on an ODD date the glass switch (GlassSwitchButton.tsx, copied from the
// owner's video). The rule is in themeSwitchOfTheDay.ts (the date in India, so the server and the browser agree). Both switches look and behave alike from outside: same props, same cookie, same data-theme, same `html.theme-fade`.
// size: "md" (default: the sign-in page) or "sm" (a header). persistTo: an address that remembers the choice for the signed-in person (ESS: "/api/theme"); leave it out where nobody is signed in or nothing is kept.
// Needs in the app: `@import` of dsp-shared/src/pixelThemeSwitch.css in its stylesheet (it pulls in glassThemeSwitch.css itself), and `html.theme-fade`. Import: import ThemeToggle from "dsp-shared/ThemeToggle";

import * as React from "react";
import PixelSwitchButton from "./PixelSwitchButton";
import GlassSwitchButton from "./GlassSwitchButton";
import { switchKindOn } from "./themeSwitchOfTheDay";

export default function ThemeToggle(props: { className?: string; persistTo?: string; size?: "md" | "sm" }) {
  // The server draws the page with ITS clock and the browser takes over with its own; both give the same India date, except for a page kept from before midnight, which is put right at once below.
  const [kind, setKind] = React.useState(() => switchKindOn(Date.now()));
  React.useEffect(() => setKind(switchKindOn(Date.now())), []);
  return kind === "glass" ? <GlassSwitchButton {...props} /> : <PixelSwitchButton {...props} />;
}
