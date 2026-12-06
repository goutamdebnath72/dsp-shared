// src/theme.ts   (dsp-shared)
//
// The light or dark choice, with no framework and no database inside so every rule can be tested alone.
// Exports: THEME_COOKIE, THEME_COOKIE_SECONDS, Theme, parseTheme(v), resolveTheme({ saved, cookie }), THEME_INIT_SCRIPT.
// The rule: a person's saved choice (the database row of THEIR ticket) wins; if there is none, this browser's cookie (the last choice made here, also used on the sign-in page, before anybody is known); if there is none either, nothing
// is chosen and the page follows the device (the script below sets it before the first paint, so there is no flash).
// Read by: every app's root layout, ESS's theme route and prefs, and the shared ThemeToggle. Import: import { THEME_COOKIE } from "dsp-shared/theme";

export type Theme = "light" | "dark";

/** The name of the cookie that remembers the last choice made in this browser. */
export const THEME_COOKIE = "ess.theme";
/** How long that cookie lives: one year. */
export const THEME_COOKIE_SECONDS = 365 * 24 * 60 * 60;

/** Gives "light" or "dark" for those two words, null for anything else (never trust a stored value). */
export function parseTheme(value: unknown): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}

/** Decides which theme the page is drawn in: the person's saved choice, else the browser's cookie, else null (follow the device). */
export function resolveTheme(input: { saved?: unknown; cookie?: unknown }): Theme | null {
  return parseTheme(input.saved) ?? parseTheme(input.cookie);
}

/** A tiny script for <head>: when the server did not choose a theme, it sets one from the device's setting before anything is painted. */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement;if(!d.getAttribute("data-theme")){d.setAttribute("data-theme",window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");}})();`;
