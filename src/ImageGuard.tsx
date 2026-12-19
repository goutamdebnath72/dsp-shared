"use client";

// src/ImageGuard.tsx   (dsp-shared)
//
// THE BROWSER SIDE OF "NO PICTURE OR ICON CAN BE SAVED, DOWNLOADED OR PRINTED" (the rule and its limits: pictureGuard.ts). It is mounted once in each app's root layout: <ImageGuard />. It
//   - puts IMAGE_GUARD_CSS on the page (no dragging or selecting; nothing is printed or saved as PDF), so no app needs a rule of its own in its stylesheet;
//   - refuses the right-click menu and the drag of a picture (an <img>, a <canvas>, a <video>, an inline <svg> icon, or anything inside a picture's frame). I listen in the capture phase on the document, so a picture added later is covered too, and I
//     never touch the page's own clicks (a picture still opens full size, or zooms, when it is clicked);
//   - HIDES EVERY PICTURE of the page (img, picture, canvas, video, inline background pictures) while the window is not the active one, while a screenshot shortcut is held (a few seconds) and while printing (my rule, 2026-12-19: all pictures of all
//     apps, not only the guide diagrams). The text stays; only the pictures go, with a small notice. I do it with one attribute on <html> (data-picture-covered) and a style rule, so no page or component needs code of its own. The clipboard is NOT
//     overwritten here (a person's own screenshot of a page must stay usable); only the guide diagrams do that. No page can stop a photograph of the screen.
// Import: import ImageGuard from "dsp-shared/ImageGuard";

import { useEffect } from "react";
import { useCaptureShield } from "./captureShield";
import { IMAGE_GUARD_CSS, PICTURE_COVERED_ATTR, isGuardedElement } from "./pictureGuard";

export default function ImageGuard() {
  const covered = useCaptureShield(true, false);
  useEffect(() => {
    const root = document.documentElement;
    if (covered) root.setAttribute(PICTURE_COVERED_ATTR, ""); else root.removeAttribute(PICTURE_COVERED_ATTR);
    return () => root.removeAttribute(PICTURE_COVERED_ATTR);
  }, [covered]);
  useEffect(() => {
    const refuse = (e: Event) => { if (isGuardedElement(e.target as Element | null)) e.preventDefault(); };
    document.addEventListener("contextmenu", refuse, true);
    document.addEventListener("dragstart", refuse, true);
    return () => {
      document.removeEventListener("contextmenu", refuse, true);
      document.removeEventListener("dragstart", refuse, true);
    };
  }, []);
  return <style data-image-guard dangerouslySetInnerHTML={{ __html: IMAGE_GUARD_CSS }} />;
}
