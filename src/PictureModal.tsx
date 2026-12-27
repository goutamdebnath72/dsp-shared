"use client";

// src/PictureModal.tsx   (dsp-shared: the ONE way a picture is enlarged in every app.)
// Import: import { PictureModal } from "dsp-shared/PictureModal";
//
// A click on a picture opens it in a modal ABOVE the current screen, as large as the screen allows and ALWAYS in its own aspect ratio (pictureBox.ts: pure CSS, so it follows the window with no measuring); a click on the picture again, a click
// outside it, the cross, or Escape closes the modal and the reader is back exactly where he was. Whatever is the picture goes in `children` and fills the box (an <img> with h-full w-full object-contain, and anything drawn over it, such as the red marks of a guide).
//   * It is a Radix dialog, like every dialog of the apps, so it can be opened from INSIDE another dialog (a guide's pop-up): the two are layered correctly, Escape closes the picture only, and a click on the picture is not "outside" the pop-up behind it.
//   * The picture is a guarded picture (data-photo, dsp-shared ImageGuard): no right-click, no drag, nothing printed.
//   * It also hides itself while the window is not the active one, when a screenshot shortcut is pressed and while printing (captureShield.ts; my rule, 2026-12-19: every enlarged picture of every app). A photograph of the screen cannot be stopped by any page.
//   * The page behind does not scroll while it is open (Radix), and the focus goes back to the picture that was clicked (also after Escape).
//   * Nothing here knows the app: sizes are rem and the picture's own pixels; colours are the layer's own (dark).

import * as React from "react";
import { Dialog as RadixDialog } from "radix-ui";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "./cn";
import ModalCloseX, { ModalXFrame } from "./ModalCloseX";
import { pictureBoxStyle, type PictureBoxOptions } from "./pictureBox";
import { seriesPosition } from "./pictureSeries";
import { CAPTURE_NOTICE, useCaptureShield } from "./captureShield";

/** Where the open picture is in a series (pictureSeries.ts), and how to step. Left out = one picture alone, as before. */
export interface PictureModalSeries {
  /** 0-based number of the open picture, and how many pictures the series has. */
  index: number;
  count: number;
  onPrev: () => void;
  onNext: () => void;
}

export interface PictureModalProps extends PictureBoxOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The picture's own size in pixels: only its shape (and, for a small picture, how far it may be enlarged) is used. */
  width: number;
  height: number;
  /** The line above the picture: what it shows. Always present for screen readers (hidden when not given). */
  title?: React.ReactNode;
  /** The line under the picture. */
  caption?: React.ReactNode;
  /** The picture itself, filling its box. */
  children: React.ReactNode;
  /** Said to the reader under the caption (default: how to close). */
  hint?: React.ReactNode;
  /** A series of pictures: a round left and a round right arrow beside the picture (and the keys ← →), and "2 / 5" under it. The picture, its size, title and caption are the open picture's own; the page changes them when onPrev / onNext is called. */
  series?: PictureModalSeries;
  /** The look of the close button: "round" (the round grey button beside the title, as before) or "x" (the shared hairline cross standing outside the picture's top-right corner, ModalCloseX; my request, 2026-12-27: it is to replace "round" everywhere once checked, so "round" will go and this prop with it). */
  closeStyle?: "round" | "x";
  /** Hide the picture when the window loses focus, on a screenshot shortcut and while printing (default true; one rule for every app). */
  shield?: boolean;
}

export const PICTURE_MODAL_HINT = "Click the picture to close";

/** Room kept at each side of the picture for an arrow, in rem, when there is a series (an arrow is 2.75rem wide). */
export const SERIES_MARGIN_REM = 4;

export function PictureModal({ open, onOpenChange, width, height, title, caption, children, hint = PICTURE_MODAL_HINT, maxScale, reserveRem, marginRem, series, shield = true, closeStyle = "round" }: PictureModalProps) {
  const covered = useCaptureShield(shield && open);
  const pos = series && series.count > 1 ? seriesPosition(series.index, series.count) : null;
  const close = () => onOpenChange(false);
  // A dialog with no trigger of its own would leave the focus on the page's body when it closes (and the pop-up behind it would lose its place): I note what had the focus when the picture opened and give it back.
  const opener = React.useRef<Element | null>(null);
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay data-picture-modal-overlay className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm data-[state=open]:animate-[rise_0.18s_ease-out]" />
        <RadixDialog.Content
          data-picture-modal
          aria-describedby={undefined}
          onOpenAutoFocus={() => { opener.current = document.activeElement; }}
          onCloseAutoFocus={(e) => { e.preventDefault(); (opener.current as HTMLElement | null)?.focus?.(); }}
          onClick={close}
          // Escape closes THIS picture only (Radix does that): I stop the key here so that a window behind it, which also closes on Escape (the intranet's search window), does not close with it.
          data-escape-own="true"
          onKeyDown={(e) => {
            if (e.key === "Escape") e.nativeEvent.stopPropagation();
            if (!series || !pos) return;
            if (e.key === "ArrowLeft") { e.preventDefault(); if (pos.hasPrev) series.onPrev(); }
            if (e.key === "ArrowRight") { e.preventDefault(); if (pos.hasNext) series.onNext(); }
          }}
          className="fixed inset-0 z-[101] flex cursor-zoom-out flex-col items-center justify-center gap-2.5 p-4 text-white focus:outline-none"
        >
          <div className="flex w-full max-w-[min(100%,90rem)] shrink-0 items-center justify-between gap-3">
            <RadixDialog.Title className={cn("min-w-0 text-sm font-bold leading-snug text-sky-200", !title && "sr-only")}>{title ?? "Picture"}</RadixDialog.Title>
            {closeStyle === "round" && (
              <RadixDialog.Close
                aria-label="Close the picture"
                data-picture-modal-close
                onClick={(e) => { e.stopPropagation(); close(); }}
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="size-5" />
              </RadixDialog.Close>
            )}
          </div>
          {(() => {
            const boxStyle = pictureBoxStyle(width, height, { maxScale, reserveRem, marginRem: marginRem ?? (pos ? SERIES_MARGIN_REM : undefined) });
            const cross = closeStyle === "x";
            const box = (
              <div data-photo="picture-modal" data-picture-modal-box className={cn("relative overflow-hidden rounded-lg shadow-2xl", cross ? "h-full w-full" : "shrink-0")} style={cross ? undefined : boxStyle}>
                {covered ? <div data-picture-modal-covered className="grid h-full w-full place-items-center bg-slate-900 p-6 text-center text-base font-bold leading-snug text-white">{CAPTURE_NOTICE}</div> : children}
              </div>
            );
            // with the cross, the box stands in a frame of its own (the cross is outside the picture, which clips); in a wide window the frame leaves room at the right for it (2.45 crosses of 2.75rem at most, with the same room at the left to keep the picture centred)
            return cross ? (
              <ModalXFrame className="shrink-0 lg:max-w-[calc(100vw-14.5rem)]" style={boxStyle}>
                <ModalCloseX data-picture-modal-close="" onClick={(e) => { e.stopPropagation(); close(); }} label="Close the picture" />
                {box}
              </ModalXFrame>
            ) : box;
          })()}
          {caption && <p className="max-w-[min(100%,60rem)] shrink-0 text-center text-xs leading-snug text-slate-200">{caption}</p>}
          {(pos || hint) && (
            <p className="shrink-0 rounded-full bg-black/40 px-3 py-1 text-center text-[0.6875rem] text-white/75">
              {pos && <span data-picture-modal-position className="font-bold text-white">{pos.label}</span>}
              {pos && hint && <span aria-hidden> · </span>}
              {hint}
              {pos && <span> · Arrows or ← → keys for the other pictures</span>}
            </p>
          )}
          {pos && (
            <>
              <SeriesArrow side="left" disabled={!pos.hasPrev} onClick={series!.onPrev} />
              <SeriesArrow side="right" disabled={!pos.hasNext} onClick={series!.onNext} />
            </>
          )}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** One of the two arrows of a series: round, bright on the dark layer, at the middle of the screen's side; dimmed (not hidden) at the end of the series. A click on it never closes the picture. */
function SeriesArrow({ side, disabled, onClick }: { side: "left" | "right"; disabled: boolean; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      data-picture-modal-arrow={side}
      aria-label={side === "left" ? "Previous picture" : "Next picture"}
      aria-disabled={disabled}
      onClick={(e) => { e.stopPropagation(); if (!disabled) onClick(); }}
      className={cn(
        "absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/20 text-white shadow-lg ring-1 ring-white/50 backdrop-blur transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white",
        side === "left" ? "left-3" : "right-3",
        disabled ? "cursor-default opacity-30" : "cursor-pointer hover:bg-white/35",
      )}
    >
      <Icon className="size-7" strokeWidth={2.5} />
    </button>
  );
}
