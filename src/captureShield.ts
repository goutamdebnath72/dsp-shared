"use client";

// src/captureShield.ts   (dsp-shared: the ONE way a diagram that must not be captured hides itself, in every app.)
// Import: import { useCaptureShield, CAPTURE_NOTICE } from "dsp-shared/captureShield";
//
// What it is for: a diagram the owner does not want taken away (the IMS CCTV setup diagram). The picture rules of every app (pictureGuard.ts, ImageGuard.tsx) already shut the casual routes: no right-click menu, no drag, no "Open image in new tab" or
// download of the file, and "Print / Save as PDF" leaves every picture out. This hook adds the best a web page CAN do against a screenshot, on top of them: the page that holds the diagram HIDES it
//   * the moment its window is no longer the active one (the window loses focus or the tab is hidden: a snipping tool, a screen recorder's own window, another program, Alt-Tab);
//   * for a few seconds when a screenshot shortcut is pressed (PrintScreen; Win + Shift + S; Cmd + Shift + 3 / 4 / 5), and the clipboard is then overwritten with the notice, so a PrintScreen does not leave the picture there;
//   * while a print or "Save as PDF" is under way.
// What no page can do, and this does NOT claim: stop a photograph of the screen, a screen capture that does not take the window's focus, or a capture made at the very instant of PrintScreen (the browser is told only after the key is up).
// `overwriteClipboard` (default true) is switched off by ImageGuard, which uses this same hook for ALL pictures of a page: a person who takes a screenshot of a page must not find the notice instead of it on the clipboard.
// Usage: `const covered = useCaptureShield();` then hide the picture (and draw CAPTURE_NOTICE over its place) while `covered` is true. Pure rule: isCaptureKey.

import { useEffect, useRef, useState } from "react";

/** How long the picture stays hidden after a screenshot shortcut, in milliseconds. */
export const CAPTURE_HOLD_MS = 4000;

/** What the hidden place says (and what the clipboard is given after PrintScreen). */
export const CAPTURE_NOTICE = "This diagram is hidden: screenshots and copies of it are not permitted. Return to this window and it will show again.";

/** The parts of a keyboard event the rule reads (a real KeyboardEvent has them all). */
export interface CaptureKeyLike {
  key?: string;
  code?: string;
  metaKey?: boolean;
  shiftKey?: boolean;
}

/** Is this a screenshot shortcut? PrintScreen; Win + Shift + S (Snipping Tool); Cmd + Shift + 3, 4 or 5 (the Mac's). The `code` is used for the digits, as Shift changes `key`. */
export function isCaptureKey(e: CaptureKeyLike): boolean {
  if (e.key === "PrintScreen" || e.code === "PrintScreen") return true;
  if (e.metaKey && e.shiftKey) return e.code === "Digit3" || e.code === "Digit4" || e.code === "Digit5" || e.code === "KeyS";
  return false;
}

/** True while the diagram must be hidden. Starts false on the server, and is worked out on the page as soon as it is there. */
export function useCaptureShield(enabled = true, overwriteClipboard = true): boolean {
  const [away, setAway] = useState(false);
  const [held, setHeld] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return;
    const hold = () => {
      setHeld(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setHeld(false), CAPTURE_HOLD_MS);
    };
    const refresh = () => setAway(!document.hasFocus() || document.visibilityState === "hidden");
    const onKey = (e: KeyboardEvent) => {
      if (!isCaptureKey(e)) return;
      hold();
      if (overwriteClipboard && e.type === "keyup") navigator.clipboard?.writeText(CAPTURE_NOTICE).catch(() => {});
    };
    refresh();
    window.addEventListener("blur", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    window.addEventListener("beforeprint", hold);
    return () => {
      window.removeEventListener("blur", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("beforeprint", hold);
      window.clearTimeout(timer.current);
    };
  }, [enabled, overwriteClipboard]);

  return enabled && (away || held);
}
