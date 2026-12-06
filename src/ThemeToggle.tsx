"use client";

// src/ThemeToggle.tsx   (dsp-shared: the ONE copy, used by ESS and IMS; there is no other file like it).
//
// THE light/dark button of every page of both apps (sign-in page and dashboard header alike). One press flips the theme: the page changes at once (the colours fade over a third of a second) and the choice is kept in the cookie that
// both apps read (THEME_COOKIE), so the next page, also the sign-in page, opens in the same theme. The icon needs no script to be right: the sun shows when the page is dark (press for light), the moon when it is light, by the same `dark:` rule as every colour.
// Size: one box, BOX below (2.75rem), and nothing else decides it, so the button is the same size wherever it is put.
//
// persistTo: an address that remembers the choice for the signed-in person (ESS: "/api/theme" keeps it in the employee's own row, so it follows them to another browser). Leave it out where nobody is signed in or nothing is kept.
// Needs in the app: the `dark:` variant on [data-theme="dark"], the `html.theme-fade` rule, the `press` class, the colours `line`, `card-solid`, `ink`, `primary`, and the Tailwind scan of this package (@source "…/node_modules/dsp-shared/src" in the app's stylesheet). Import: import ThemeToggle from "dsp-shared/ThemeToggle";

import { Moon, Sun } from "lucide-react";
import { THEME_COOKIE, THEME_COOKIE_SECONDS } from "./theme";

const BOX = "size-11";
const ICON = "size-5";

export default function ThemeToggle({ className, persistTo }: { className?: string; persistTo?: string }) {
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

  return (
    <button
      type="button"
      onClick={flip}
      aria-label="Switch between the light and the dark theme"
      title="Switch theme"
      className={`press grid ${BOX} shrink-0 cursor-pointer place-items-center rounded-2xl border border-line bg-card-solid/70 text-ink transition hover:-translate-y-0.5 hover:border-primary-500/50 hover:text-primary-600 dark:hover:text-primary-300${className ? ` ${className}` : ""}`}
    >
      <Sun className={`hidden ${ICON} dark:block`} />
      <Moon className={`${ICON} dark:hidden`} />
    </button>
  );
}
