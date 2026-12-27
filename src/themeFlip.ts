"use client";

// src/themeFlip.ts   (dsp-shared)
//
// What EVERY light/dark switch does when it is pressed, written once so the pixel switch and the glass switch (ThemeToggle.tsx picks one by the day) cannot drift apart:
// it flips the page's data-theme at once (the colours fade by `html.theme-fade` in each app's stylesheet, for 0.45 s), keeps the choice in the cookie both apps read (THEME_COOKIE), and, where an address is given, tells the server so the
// choice follows the signed-in person to another browser. It also reports whether the page is dark now (for a screen reader's "on / off") and how many times the theme has CHANGED since the page opened (`changes`, 0 until then: a switch that plays
// a move on a change uses it to start the move, and plays nothing when the page simply opens in dark; a change made elsewhere counts too).
// Export: useThemeFlip(persistTo?) -> { dark, changes, flip }. Import: import { useThemeFlip } from "dsp-shared/themeFlip";

import * as React from "react";
import { THEME_COOKIE, THEME_COOKIE_SECONDS } from "./theme";

export function useThemeFlip(persistTo?: string): { dark: boolean; changes: number; flip: () => void } {
  const [dark, setDark] = React.useState(false);
  const [changes, setChanges] = React.useState(0);
  React.useEffect(() => {
    const root = document.documentElement;
    let before: boolean | null = null;
    const read = () => {
      const now = root.dataset.theme === "dark";
      if (before !== null && before !== now) setChanges((c) => c + 1);
      before = now;
      setDark(now);
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);

  function flip() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.classList.add("theme-fade");
    root.dataset.theme = next;
    window.setTimeout(() => root.classList.remove("theme-fade"), 450);
    // the cookie at once (the next page already reads it) ...
    document.cookie = `${THEME_COOKIE}=${next}; Path=/; Max-Age=${THEME_COOKIE_SECONDS}; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
    // ... then, where asked, the server keeps it for the person
    if (persistTo) {
      void fetch(persistTo, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ theme: next }) }).catch(() => {});
    }
  }

  return { dark, changes, flip };
}
