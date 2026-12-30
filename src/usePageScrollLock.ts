"use client";

// src/usePageScrollLock.ts   (dsp-shared)
// Import: import { usePageScrollLock } from "dsp-shared/usePageScrollLock";
//
// THE PAGE BEHIND A WINDOW DOES NOT SCROLL (my request, 2026-12-30): while a window that covers the page is on the screen, turning the mouse wheel must not move the page behind it.
// Every such window calls this hook once (`usePageScrollLock()` in a window that exists only while it is open, or `usePageScrollLock(isOpen)` in one that stays mounted), next to its dark layer (scrim.css).
// It is the shared lock of scrollLock.ts underneath: the first window locks the page, the last one to close frees it, in whatever order they close.
import * as React from "react";
import { lockPageScroll } from "./scrollLock";

export function usePageScrollLock(active: boolean = true): void {
  React.useEffect(() => {
    if (!active) return;
    const lock = lockPageScroll();
    return () => lock.release();
  }, [active]);
}
