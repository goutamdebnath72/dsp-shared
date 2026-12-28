"use client";

// src/ModalCloseX.tsx   (dsp-shared: the ONE close cross of every modal in the three apps.)
// Import: import ModalCloseX, { ModalXFrame } from "dsp-shared/ModalCloseX";
//
// THE LOOK (copied from a product site's picture window that I measured, my request, 2026-12-27): no button, no circle, no background. Only a white cross of two hairlines at exactly 45 degrees, corner to corner of a square, with flat (butt) ends, standing OUTSIDE the modal, to the right of its top-right
// corner, its middle level with the modal's top edge, on the dark layer behind the modal. Measured on that page: the cross is square; the gap from the modal's right edge to the cross is 1.45 times the cross; the cross rises 0.56 of its own size above the modal's top edge; its lines are about 0.03 of its size thick.
// THE SIZE FOLLOWS THE MODAL: the cross is 4.2% of the modal's width (container units, no measuring), never more than 2.75rem (the largest, for the biggest modals) and never less than 1.25rem (for the small ones); its gap, its rise and its line thickness are the same fractions of its size, so the whole mark scales as one piece.
// Where there is no room beside the modal (a window narrower than 64rem) the cross stands just ABOVE the modal's top-right corner (a picture on the dark layer) or INSIDE its top-right corner (a window of words), with the same size.
// USE: wrap the modal's own box in <ModalXFrame> (it is the box whose width the size follows, it must have a width of its own and must not clip: `overflow` visible) and put <ModalCloseX /> inside it. It is a Radix dialog close button, so it closes the dialog it stands in; it needs no click handler of its own.
// A frame that is as wide as its content cannot measure itself that way (the shared Dialog): it sets --modal-x on the frame instead, from `modalXRem(width)`, and the cross uses that. A modal that is not a Radix dialog (a framer-motion window, a drawer) uses <ModalCross onClick={close} /> the same way.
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
  /** Inside the corner: how far from the top and from the right, in crosses. */
  inset: 0.7,
} as const;

/** The cross's side in rem for a modal `widthRem` wide: a share of its width, kept between the smallest and the largest. (For a box that cannot measure itself with container units.) */
export const modalXRem = (widthRem: number): number => Math.min(MODAL_X.maxRem, Math.max(MODAL_X.minRem, (MODAL_X.shareOfWidth / 100) * widthRem));

/** The cross's side as a CSS length: a share of the frame's width (container units), kept between the smallest and the largest. */
export const modalXSize = (): string => `clamp(${MODAL_X.minRem}rem, ${MODAL_X.shareOfWidth}cqw, ${MODAL_X.maxRem}rem)`;

/** For a modal that is not a Radix dialog and measures nothing: the style of its frame (an element with a width of its own, `relative`, not clipping) so that the cross can follow the frame's width; and the room a wide window must leave at its sides for the cross (add it to the window's own maximum width: `lg:max-w-[min(56rem,calc(100vw-14.5rem))]`). */
export const MODAL_X_FRAME_STYLE: React.CSSProperties = { containerType: "inline-size" };
export const MODAL_X_ROOM = "calc(100vw - 14.5rem)";

/** The box the cross stands in: it measures the modal's width for the cross (container units) and is the place the cross is measured from. Give it the modal's own width (and aspect ratio, if it has one). */
export function ModalXFrame({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <div className={cn("relative", className)} style={{ containerType: "inline-size", ...style }}>
      {children}
    </div>
  );
}

export type ModalCrossPlace =
  /** beside the modal's top-right corner on the dark layer (a window 64rem wide or more); on a narrower one, ABOVE the corner (white, for a picture) */
  | "outside"
  /** beside the corner on a wide window; INSIDE the corner on a narrower one (ink colour, for a window of words that has no room at its side) */
  | "outside-inside"
  /** always inside the corner (a drawer, a sheet): ink colour */
  | "inside";

/** The words of each place, written out whole because Tailwind reads class names as written. */
const PLACE: Record<ModalCrossPlace, string> = {
  outside: "right-0 top-[calc(var(--mx)*-1.6)] text-white lg:right-[calc(var(--mx)*-2.45)] lg:top-[calc(var(--mx)*-0.56)]",
  "outside-inside": "right-[calc(var(--mx)*0.7)] top-[calc(var(--mx)*0.7)] text-ink lg:right-[calc(var(--mx)*-2.45)] lg:top-[calc(var(--mx)*-0.56)] lg:text-white",
  inside: "right-[calc(var(--mx)*0.7)] top-[calc(var(--mx)*0.7)] text-ink",
};

export interface ModalCrossProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  label?: string;
  place?: ModalCrossPlace;
  /** For a window that stands on the page itself (no dark layer): the cross is white drawn in "difference" mode, so it turns white over a dark part of the page behind it and black over a light part (my request, 2026-12-28). */
  adaptive?: boolean;
}

/** THE CROSS ITSELF, a plain button (any modal can use it with its own onClick). Its place is measured from the nearest positioned ancestor, the modal's frame. */
export const ModalCross = React.forwardRef<HTMLButtonElement, ModalCrossProps>(function ModalCross({ label = "Close", place = "outside", adaptive = false, className, style, type = "button", ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      {...rest}
      // --mx is the frame's --modal-x when the frame set one (a box that cannot measure itself), else a share of the frame's width
      style={{ "--mx": `var(--modal-x, ${modalXSize()})`, ...style } as React.CSSProperties}
      className={cn(
        "absolute z-10 block size-[var(--mx)] cursor-pointer p-0 opacity-90 transition-opacity hover:opacity-100",
        PLACE[place],
        adaptive && "!text-white opacity-100 mix-blend-difference",
        // a hit area wider than the hairlines, without changing the look
        "before:absolute before:-inset-3 before:content-['']",
        "focus:outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-current",
        className,
      )}
    >
      <svg viewBox="0 0 100 100" aria-hidden className="block size-full overflow-visible" fill="none" stroke="currentColor" strokeLinecap="butt">
        <line x1="0" y1="0" x2="100" y2="100" vectorEffect="non-scaling-stroke" style={{ strokeWidth: `max(1px, calc(var(--mx) * ${MODAL_X.stroke}))` }} />
        <line x1="100" y1="0" x2="0" y2="100" vectorEffect="non-scaling-stroke" style={{ strokeWidth: `max(1px, calc(var(--mx) * ${MODAL_X.stroke}))` }} />
      </svg>
    </button>
  );
});

/** The cross of a Radix dialog: it closes the dialog it stands in, and needs no click handler of its own. */
export default function ModalCloseX({ onClick, ...props }: ModalCrossProps) {
  return (
    <RadixDialog.Close asChild>
      <ModalCross onClick={onClick} {...props} />
    </RadixDialog.Close>
  );
}
