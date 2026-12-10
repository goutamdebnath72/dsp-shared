"use client";

// src/TruncationScroller.tsx   (dsp-shared: the ONE copy, for every app)
//
// MOUNT ONCE in each app's root layout:  <TruncationScroller />   (import TruncationScroller from "dsp-shared/TruncationScroller";)
// From then on EVERY label that is cut off with an ellipsis (a Tailwind `truncate`, or any single line with `text-overflow: ellipsis`) shows its rest the same way everywhere: while the pointer or the keyboard focus is on its entry, the text rotates left, endlessly and without a seam;
// otherwise it is the plain text. Nothing has to be wrapped or marked in any page, so a label added tomorrow is covered the day it is written. The rules and the browser side: truncation.ts, truncationScroll.ts; the speed: marqueeSlide.ts.
import { useEffect } from "react";
import { startTruncationScroll } from "./truncationScroll";
import { TRUNCATION_CSS } from "./truncation";

export default function TruncationScroller() {
  useEffect(() => startTruncationScroll(), []);
  return <style data-truncation-scroller dangerouslySetInnerHTML={{ __html: TRUNCATION_CSS }} />;
}
