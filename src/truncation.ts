// src/truncation.ts   (dsp-shared; pure, no browser)
//
// THE RULES OF "WHEN A TEXT IS CUT OFF IT ROTATES" (the browser side is truncationScroll.ts, mounted once by TruncationScroller.tsx; how fast it turns is marqueeSlide.ts).
//   isCutOff             is this box one that shows "Pending Incidents (…" with an ellipsis, and is something really hidden? Only a single line cut by `text-overflow: ellipsis` qualifies (a Tailwind `truncate`): a label that fits, a text that wraps or is
//                        clamped to several lines, or a box that merely clips, is never touched.
//   readableText         the text as the eye sees it in a single line (runs of white space are one space).
//   TRUNCATION_ENTRY_SELECTOR  the "entries" (a link, a button, a menu item, an option, a tab) whose pointer or keyboard focus makes every cut-off label inside them turn; for anything else, the cut-off text under the pointer turns.
//   TRUNCATION_CSS       while a label turns, its own letters are made invisible (the turning copy is drawn over it), so the page's own rules for the text are never touched.
import { marqueeOverflows } from "./marqueeSlide";

/** The attribute that marks a label whose own letters are hidden while its turning copy is drawn over it. */
export const LIVE_ATTR = "data-truncate-live";

export const TRUNCATION_ENTRY_SELECTOR = 'a,button,summary,[role="menuitem"],[role="option"],[role="tab"],[role="treeitem"],[role="link"],[role="button"]';

export const TRUNCATION_CSS = `[${LIVE_ATTR}],[${LIVE_ATTR}] *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}`;

/** What is read from a box to decide: its computed style, and its content width against its visible width. */
export interface BoxFacts {
  textOverflow: string;
  overflowX: string;
  whiteSpace: string;
  display: string;
  scrollWidth: number;
  clientWidth: number;
}

export function isCutOff(f: BoxFacts): boolean {
  if (!f.textOverflow.includes("ellipsis")) return false;
  if (f.overflowX === "visible") return false;
  if (!(f.whiteSpace === "nowrap" || f.whiteSpace === "pre")) return false;
  if (f.display === "-webkit-box") return false; // a clamp to several lines
  return marqueeOverflows(f.scrollWidth, f.clientWidth);
}

/** The text of a label in one line, as the eye reads it. */
export const readableText = (raw: string | null | undefined): string => String(raw ?? "").replace(/\s+/g, " ").trim();
