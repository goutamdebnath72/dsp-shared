"use client";

// src/ModalCloseX.tsx   (dsp-shared: the ONE close cross of every modal in the three apps.)
// Import: import ModalCloseX, { ModalXFrame } from "dsp-shared/ModalCloseX";
//
// THE LOOK (copied from a product site's picture window that I measured, my request, 2026-12-27): no button, no circle, no background. Only a white cross of two hairlines at exactly 45 degrees, corner to corner of a square, with flat (butt) ends, standing OUTSIDE the modal, to the right of its top-right
// corner, its middle level with the modal's top edge, on the dark layer behind the modal. Measured on that page: the cross is square; the gap from the modal's right edge to the cross is 1.45 times the cross; the cross rises 0.56 of its own size above the modal's top edge; its lines are about 0.03 of its size thick.
// THE SIZE FOLLOWS THE MODAL: the cross is 4.2% of the modal's width (container units, no measuring), never more than 2.75rem (the largest, for the biggest modals) and never less than 1.25rem (for the small ones); its gap, its rise and its line thickness are the same fractions of its size, so the whole mark scales as one piece.
// Where there is no room beside the modal (a window narrower than 64rem) the cross stands just ABOVE the modal's top-right corner instead, with the same size.
// USE: wrap the modal's own box in <ModalXFrame> (it is the box whose width the size follows, and it must not clip: `overflow` visible) and put <ModalCloseX /> inside it. It is a Radix dialog close button, so it closes the dialog it stands in; it needs no click handler of its own.
// Everything is rem, a fraction of the cross or a 1px hairline. The colour is white: it stands on the dark layer, never on the modal. Tested by ModalCloseX.selftest.tsx. Read by: PictureModal (closeStyle="x").

import * as React from "react";
import { Dialog as RadixDialog } from "radix-ui";
import { cn } from "./cn";

/** The measured proportions, in one place. (The class names below spell the same numbers, because Tailwind reads class names as written; ModalCloseX.selftest.tsx fails if they drift apart.) */
export const MODAL_X = {
  minRem: 1.25,
  maxRem: 2.75,
  /** The cross's size as a percentage of the modal's width. */
  shareOfWidth: 4.2,
  /** Gap between the modal's right edge and the cross, in crosses. */
  gap: 1.45,
  /** How far the cross rises above the modal's top edge, in crosses. */
  rise: 0.56,
  /** Thickness of the two lines, in crosses (never under 1px). */
  stroke: 0.032,
  /** Above the corner (narrow windows): the space between the cross and the modal, in crosses. */
  cornerGap: 0.6,
} as const;

/** The cross's side as a CSS length: a share of the frame's width, kept between the smallest and the largest. */
export const modalXSize = (): string => `clamp(${MODAL_X.minRem}rem, ${MODAL_X.shareOfWidth}cqw, ${MODAL_X.maxRem}rem)`;

/** The box the cross stands in: it measures the modal's width for the cross (container units) and is the place the cross is measured from. Give it the modal's own width (and aspect ratio, if it has one). */
export function ModalXFrame({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <div className={cn("relative", className)} style={{ containerType: "inline-size", ...style }}>
      {children}
    </div>
  );
}

export default function ModalCloseX({ label = "Close", className, onClick, ...rest }: { label?: string; className?: string; onClick?: React.MouseEventHandler<HTMLButtonElement> } & Record<`data-${string}`, string | boolean | undefined>) {
  return (
    <RadixDialog.Close
      aria-label={label}
      onClick={onClick}
      {...rest}
      style={{ "--mx": modalXSize() } as React.CSSProperties}
      className={cn(
        // wide windows: outside, right of the top-right corner, 1.45 crosses away, 0.56 of a cross above the top edge; narrow windows: above the corner, 0.6 of a cross clear of it
        "absolute right-0 top-[calc(var(--mx)*-1.6)] lg:right-[calc(var(--mx)*-2.45)] lg:top-[calc(var(--mx)*-0.56)]",
        "z-10 block size-[var(--mx)] cursor-pointer p-0 text-white opacity-90 transition-opacity hover:opacity-100",
        // a hit area wider than the hairlines, without changing the look
        "before:absolute before:-inset-3 before:content-['']",
        "focus:outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-white",
        className,
      )}
    >
      <svg viewBox="0 0 100 100" aria-hidden className="block size-full overflow-visible" fill="none" stroke="currentColor" strokeLinecap="butt">
        <line x1="0" y1="0" x2="100" y2="100" vectorEffect="non-scaling-stroke" style={{ strokeWidth: `max(1px, calc(var(--mx) * ${MODAL_X.stroke}))` }} />
        <line x1="100" y1="0" x2="0" y2="100" vectorEffect="non-scaling-stroke" style={{ strokeWidth: `max(1px, calc(var(--mx) * ${MODAL_X.stroke}))` }} />
      </svg>
    </RadixDialog.Close>
  );
}
