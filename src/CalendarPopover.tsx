"use client";
// src/CalendarPopover.tsx
//
// THE WINDOW THE SHARED CALENDAR OPENS IN, for every date box of the three apps (my request, 2026-12-28): it hangs under the box (or above it when there is no room), is the same size and the same card everywhere (DateCalendar.tsx), and closes by itself.
// It follows the box when the page is scrolled or the window is resized, and no box, card or scrolling area it sits in can cut it off (it is drawn outside them).
//
// Opens under `anchor` (the whole date box, so the calendar lines up with the box's left edge; if it would run off the right edge it lines up with the box's right edge). Below the box when the calendar fits there, else above it, else on the side with more room (it then covers part of the box).
// When the calendar grows (the Month view is taller than the Week view) it grows away from the box, and is moved back into the window if it would run out of it.
// Where it is drawn: into the page body, except when the box sits inside a Radix popover or dialog; then it is drawn inside that one (a press in the calendar is then a press inside the popover, so the popover is not dismissed by it), and its place is corrected for that popover's own offset.
// Closes (onClose) when: a day is picked (after a short moment so the pill is seen sliding to the day), Escape is pressed (focus goes back to the box), or a press lands outside the calendar and outside the box (the box's own button toggles it).
// `focusOnOpen`: put the focus on the chosen day when it opens, for a person using the keyboard; with the mouse the focus stays where it was (the date box), so typing a date still works while the calendar is open.
// Props: anchor, open, onClose, focusOnOpen, closeAfterPickMs, and everything DateCalendar takes (value, onPick, min, max, events, onAdd, ...).

import * as React from "react";
import { createPortal } from "react-dom";
import DateCalendar, { type DateCalendarProps } from "./DateCalendar";

export interface Box { left: number; right: number; top: number; bottom: number }
/** `top` is the calendar's top edge, or, when `up` is true, the edge it stands on (the calendar's bottom edge, which is then moved up by its own height, so it grows upward from the box). */
export interface Placement { left: number; top: number; side: "below" | "above"; up: boolean }

/** Where the calendar goes. Pure: numbers in, numbers out, so every case (room below, room above, neither, a box near the right edge, a calendar that grew) is tested without a browser.
 *  `card` is the calendar's width and its height now; `view` the window's size; `gap` the space between box and calendar; `margin` the space kept free at the window's edges; `side` keeps the side chosen when it opened (the calendar does not jump from below the box to above it when it grows). */
export function placeCalendar(anchor: Box, card: { width: number; height: number }, view: { width: number; height: number }, gap: number, margin: number, side?: "below" | "above"): Placement {
  let left = anchor.left;
  if (left + card.width > view.width - margin) left = anchor.right - card.width >= margin ? anchor.right - card.width : view.width - margin - card.width;
  left = Math.max(margin, left);
  const room = { below: view.height - anchor.bottom - gap - margin, above: anchor.top - gap - margin };
  const chosen = side ?? (card.height <= room.below ? "below" : card.height <= room.above ? "above" : room.below >= room.above ? "below" : "above");
  if (chosen === "below") {
    const top = Math.max(margin, Math.min(anchor.bottom + gap, view.height - margin - card.height));
    return { left, top, side: "below", up: false };
  }
  const standing = anchor.top - gap;
  if (standing - card.height < margin) return { left, top: margin, side: "above", up: false };
  return { left, top: standing, side: "above", up: true };
}

/** The popovers and dialogs of Radix, in which a calendar is drawn when its box is inside one. */
export const LAYER_SELECTOR = '[data-radix-popper-content-wrapper], [role="dialog"]';

/** How long after a day is picked the calendar stays, in ms: long enough to see the pill slide to the day. */
export const CLOSE_AFTER_PICK_MS = 380;

export interface CalendarPopoverProps extends Omit<DateCalendarProps, "className"> {
  anchor: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  focusOnOpen?: boolean;
  closeAfterPickMs?: number;
}

export default function CalendarPopover({ anchor, open, onClose, focusOnOpen = false, closeAfterPickMs = CLOSE_AFTER_PICK_MS, onPick, ...calendar }: CalendarPopoverProps) {
  const pop = React.useRef<HTMLDivElement>(null);
  const side = React.useRef<"below" | "above" | undefined>(undefined);
  const [place, setPlace] = React.useState<Placement | null>(null);
  const [shift, setShift] = React.useState({ x: 0, y: 0 });
  const closing = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // the box is read while drawing: the calendar opens only after a press, so the box is in the page by then
  const host = open ? (anchor.current?.closest<HTMLElement>(LAYER_SELECTOR) ?? null) : null;
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

  const measure = React.useCallback(() => {
    const a = anchor.current, p = pop.current;
    if (!a || !p) return;
    const size = p.querySelector<HTMLElement>(".dcal") ?? p; // its layout size (not the size on screen, which the opening animation shrinks a little)
    const r = a.getBoundingClientRect();
    const next = placeCalendar({ left: r.left, right: r.right, top: r.top, bottom: r.bottom }, { width: size.offsetWidth, height: size.offsetHeight }, { width: document.documentElement.clientWidth, height: window.innerHeight }, 0.5 * rem(), 0.5 * rem(), side.current);
    side.current = next.side;
    setPlace((old) => (old && old.left === next.left && old.top === next.top && old.up === next.up ? old : next));
  }, [anchor]);

  React.useLayoutEffect(() => {
    if (!open) { side.current = undefined; setPlace(null); setShift({ x: 0, y: 0 }); return; }
    measure();
    const again = () => measure();
    window.addEventListener("resize", again);
    window.addEventListener("scroll", again, true);
    const card = pop.current?.querySelector(".dcal");
    const watch = card && typeof ResizeObserver !== "undefined" ? new ResizeObserver(again) : null;
    if (card) watch?.observe(card);
    return () => { window.removeEventListener("resize", again); window.removeEventListener("scroll", again, true); watch?.disconnect(); };
  }, [open, measure]);

  // a popover or dialog that moves itself with a transform becomes the reference of "fixed" inside it: find how far the calendar landed from where it was asked to be, once, and move it back
  React.useLayoutEffect(() => {
    const p = pop.current;
    if (!open || !place || !p) return;
    const r = p.getBoundingClientRect();
    const dx = place.left - r.left, dy = (place.up ? place.top - r.height : place.top) - r.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) setShift((s) => ({ x: s.x + dx, y: s.y + dy }));
  }, [open, place, host]);

  React.useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (!t || pop.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
      anchor.current?.querySelector<HTMLElement>("input, button")?.focus();
    };
    document.addEventListener("pointerdown", down, true);
    // on the window, in the capture phase, so that it runs BEFORE the Escape handler a Radix layer (the IMS filter window) keeps on the document: Escape closes only the calendar and leaves that window open
    window.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); };
  }, [open, onClose, anchor]);

  React.useEffect(() => {
    if (!open || !place || !focusOnOpen) return;
    pop.current?.querySelector<HTMLElement>('.dcal-rows button[tabindex="0"]')?.focus();
  }, [open, focusOnOpen, place === null]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => () => clearTimeout(closing.current), []);
  React.useEffect(() => { if (!open) clearTimeout(closing.current); }, [open]);

  if (!open || typeof document === "undefined") return null;
  const style: React.CSSProperties = place
    ? { position: "fixed", left: place.left + shift.x, top: place.top + shift.y, transform: place.up ? "translateY(-100%)" : undefined, zIndex: 100000, pointerEvents: "auto" }
    : { position: "fixed", left: 0, top: 0, zIndex: 100000, pointerEvents: "auto", visibility: "hidden" };
  return createPortal(
    <div ref={pop} className="dcal-pop" style={style} role="dialog" aria-label="Choose a date">
      <div className="dcal-pop-in" data-side={place?.side}>
        <DateCalendar
          {...calendar}
          onPick={(day) => {
            onPick(day);
            clearTimeout(closing.current);
            closing.current = setTimeout(onClose, closeAfterPickMs);
          }}
        />
      </div>
    </div>,
    host ?? document.body,
  );
}
