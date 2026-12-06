"use client";

// src/ImageGuard.tsx   (dsp-shared)
//
// THE BROWSER SIDE OF "NO PICTURE OR ICON CAN BE SAVED, DOWNLOADED OR PRINTED" (the rule and its limits: pictureGuard.ts). It is mounted once in each app's root layout: <ImageGuard />. It
//   - puts IMAGE_GUARD_CSS on the page (no dragging or selecting; nothing is printed or saved as PDF), so no app needs a rule of its own in its stylesheet;
//   - refuses the right-click menu and the drag of a picture (an <img>, a <canvas>, a <video>, an inline <svg> icon, or anything inside a picture's frame). I listen in the capture phase on the document, so a picture added later is covered too, and I
//     never touch the page's own clicks (a picture still opens full size, or zooms, when it is clicked).
// Import: import ImageGuard from "dsp-shared/ImageGuard";

import { useEffect } from "react";
import { IMAGE_GUARD_CSS, isGuardedElement } from "./pictureGuard";

export default function ImageGuard() {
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
