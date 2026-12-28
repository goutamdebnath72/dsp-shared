"use client";

// src/SlideTrack.tsx
//
// THE SLOW-MO CONTINUITY ROW (my request, 2026-12-28, from the video "slide with bounce effect.mp4"): a row of items that are chosen by a click, with ONE pill that slides from the old item to the new one, stretching on its way, flying a little past the target and bouncing back (src/slidePillCurves.ts has the measured motion).
// It is the one place for this motion in all the apps. The row keeps its own look and its own buttons (their roles, keys and colours): SlideTrack only draws the pill behind them and moves it.
//
// HOW AN APP USES IT
//   <SlideTrack className="inline-flex gap-1 rounded-2xl p-1" pillClassName="bg-primary-600" role="radiogroup" aria-label="View">
//     {options.map((o) => <button key={o.value} data-slide-item role="radio" aria-checked={o.value === value} onClick={...}>{o.label}</button>)}
//   </SlideTrack>
//   - every item carries the attribute data-slide-item; the chosen one is the item that says so in the usual way (aria-checked, aria-selected, aria-pressed, aria-current or data-active);
//   - an item may carry data-slide-pill="class names" to give the pill other classes while it is chosen (a green pill for "Clear", an amber one for "Doubtful"): the pill fades from one colour to the other while it travels;
//   - the text colour of the chosen item is the app's own (it changes while the pill arrives); the chosen item must not paint a background of its own, the pill is its background.
// Measuring: after every render the chosen item is measured against the row (in rem, so a scrolled row and every screen size are right), and the pill's edges are set. The first time nothing moves (the pill just appears); a resize puts the pill in place without a slide.
// The pill takes its corners from the chosen item.
// The pill lives in a clip box (.dsl-clip) the size of the row's content, so its flight past the first or the last item stops at the row's edge.
// Exports: default SlideTrack, SLIDE_SELECTOR.

import * as React from "react";
import { SLIDE_CSS } from "./slidePillCss";
import { SLIDE_LEAD, SLIDE_TRAIL, linearEasing, pastScale, scalePast } from "./slidePillCurves";
import { itemShift } from "./slideShift";

/** What marks the chosen item (the app uses whichever its buttons already say). */
export const SLIDE_SELECTOR = "[data-slide-item][aria-checked='true'],[data-slide-item][aria-selected='true'],[data-slide-item][aria-pressed='true'],[data-slide-item][aria-current]:not([aria-current='false']),[data-slide-item][data-active]";

const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;
const rootRem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

export interface SlideTrackProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  children: React.ReactNode;
  /** The element the row is drawn with. */
  as?: "div" | "nav";
  /** The classes of the pill (its colour, its corners, its shadow). */
  pillClassName?: string;
}

export default function SlideTrack({ as: Tag = "div", className, pillClassName, children, ...rest }: SlideTrackProps) {
  const track = React.useRef<HTMLElement>(null);
  const pill = React.useRef<HTMLSpanElement>(null);
  const last = React.useRef<{ item: Element | null; centre: number; middle: number; key: string }>({ item: null, centre: 0, middle: 0, key: "" });
  // my request, 2026-12-28: a row that starts with NOTHING chosen (the Raise form's two Yes/No questions) must show the slow-motion stretch for its first answer too: `hadNone` remembers that the row stood without a chosen item, `clickedAt` that a person has just pressed something in it
  const hadNone = React.useRef(false);
  const clickedAt = React.useRef(-Infinity);

  const place = React.useCallback((slide: boolean) => {
    const box = track.current;
    const bar = pill.current;
    if (!box || !bar) return;
    const item = box.querySelector(SLIDE_SELECTOR);
    if (!item) { box.removeAttribute("data-ready"); hadNone.current = true; last.current = { item: null, centre: 0, middle: 0, key: "" }; return; }
    const rem = rootRem();
    const b = box.getBoundingClientRect();
    const rect = item.getBoundingClientRect();
    if (!rect.width) return; // hidden for now (a closed panel): measured again when it shows
    // the item as it stands in the row: a hover that lifts it (a translate) must not move the pill with it, or the pill would stand partly outside its clip box all through the slide and lose its top border (src/slideShift.ts)
    const sh = itemShift(getComputedStyle(item), rect.width, rect.height);
    const r = { left: rect.left - sh.x, right: rect.right - sh.x, top: rect.top - sh.y, bottom: rect.bottom - sh.y, width: rect.width, height: rect.height };
    // the clip box (and so the pill's right and bottom edges) is as big as what the row really scrolls: a row that does not scroll but has something hanging out of it (a drop-down list opened under a tab, an absolute badge) is measured by its own size, or the pill would stretch down to that overhang
    const cs = getComputedStyle(box);
    const scrolls = (v: string) => v === "auto" || v === "scroll" || v === "hidden" || v === "clip";
    const widthPx = scrolls(cs.overflowX) ? Math.max(box.clientWidth, box.scrollWidth) : box.clientWidth;
    const heightPx = scrolls(cs.overflowY) ? Math.max(box.clientHeight, box.scrollHeight) : box.clientHeight;
    const left = (r.left - b.left - box.clientLeft + box.scrollLeft) / rem;
    const top = (r.top - b.top - box.clientTop + box.scrollTop) / rem;
    const right = (widthPx - (r.right - b.left - box.clientLeft + box.scrollLeft)) / rem;
    const bottom = (heightPx - (r.bottom - b.top - box.clientTop + box.scrollTop)) / rem;
    const centre = left + (r.width / rem) / 2;
    const middle = top + (r.height / rem) / 2;
    // the pill flies a little past the target and must not leave the row (it would hang over the border at the first and the last item): the clip box is as big as the row's whole content, also when the row scrolls
    const cw = `${(widthPx / rem).toFixed(3)}rem`, ch = `${(heightPx / rem).toFixed(3)}rem`;
    if (box.style.getPropertyValue("--dsl-cw") !== cw) box.style.setProperty("--dsl-cw", cw);
    if (box.style.getPropertyValue("--dsl-ch") !== ch) box.style.setProperty("--dsl-ch", ch);
    // nothing changed since the last time (the observers call once when they start looking): leave the pill alone, a slide in flight must not be cut
    const key = [left, top, right, bottom].map((n) => n.toFixed(3)).join("|");
    if (last.current.item === item && last.current.key === key) return;
    // the pill takes the corners of the chosen item (a row of tabs with only its top corners rounded gets a pill with only its top corners rounded), so no row has to say its radius twice
    bar.style.borderRadius = getComputedStyle(item).borderRadius;
    const moved = last.current.item !== null && last.current.item !== item;
    // the FIRST answer of a row that had none: the pill starts as a thin line at the middle of the chosen item and stretches out to its full size with the same slow spring (both edges follow the curves of a slide to the right)
    const emerge = last.current.item === null && hadNone.current && !box.hasAttribute("data-ready") && performance.now() - clickedAt.current < 1500;
    hadNone.current = false;
    if (emerge) {
      const setv = (k: string, v: number) => bar.style.setProperty(k, `${v.toFixed(4)}rem`);
      box.setAttribute("data-snap", ""); box.setAttribute("data-axis", "x"); box.setAttribute("data-dir", "right");
      box.style.removeProperty("--dsl-lead"); box.style.removeProperty("--dsl-trail");
      setv("--dsl-l", centre); setv("--dsl-r", widthPx / rem - centre); setv("--dsl-t", top); setv("--dsl-b", bottom);
      const ownClass = [pillClassName, (item as HTMLElement).dataset.slidePill].filter(Boolean).join(" ");
      bar.className = ownClass ? `dsl-pill ${ownClass}` : "dsl-pill dsl-plain";
      box.setAttribute("data-ready", "");
      last.current = { item, centre, middle, key };
      void bar.offsetWidth; // the thin line is drawn before it is let go
      requestAnimationFrame(() => requestAnimationFrame(() => { box.removeAttribute("data-snap"); setv("--dsl-l", left); setv("--dsl-r", right); }));
      return;
    }
    if (!slide || !box.hasAttribute("data-ready")) box.setAttribute("data-snap", "");
    else box.removeAttribute("data-snap");
    if (moved) {
      // the way is mostly along the row (left or right) or mostly down it (a side menu: up or down); the edge in front and the edge behind follow that axis
      const dx = centre - last.current.centre, dy = middle - last.current.middle;
      const down = Math.abs(dy) > Math.abs(dx);
      box.setAttribute("data-axis", down ? "y" : "x");
      box.setAttribute("data-dir", down ? (dy >= 0 ? "down" : "up") : dx >= 0 ? "right" : "left");
      // a long way must not throw the pill far beyond the row: the fly-past is scaled down so it never exceeds what the video shows (about half the pill's size along the way), a short way keeps all of it
      const k = pastScale(down ? dy : dx, (down ? r.height : r.width) / rem);
      if (k < 1 && typeof CSS !== "undefined" && CSS.supports("transition-timing-function", "linear(0, 1)")) {
        box.style.setProperty("--dsl-lead", linearEasing(scalePast(SLIDE_LEAD, k)));
        box.style.setProperty("--dsl-trail", linearEasing(scalePast(SLIDE_TRAIL, k)));
      } else { box.style.removeProperty("--dsl-lead"); box.style.removeProperty("--dsl-trail"); }
    }
    const set = (k: string, v: number) => bar.style.setProperty(k, `${v.toFixed(4)}rem`);
    set("--dsl-l", left); set("--dsl-r", right); set("--dsl-t", top); set("--dsl-b", bottom);
    const own = [pillClassName, (item as HTMLElement).dataset.slidePill].filter(Boolean).join(" ");
    bar.className = own ? `dsl-pill ${own}` : "dsl-pill dsl-plain";
    last.current = { item, centre, middle, key };
    if (!box.hasAttribute("data-ready")) {
      // the first time: the pill stands in place, and the slide is allowed from the next frame on
      requestAnimationFrame(() => requestAnimationFrame(() => { box.removeAttribute("data-snap"); box.setAttribute("data-ready", ""); }));
    } else if (!slide) {
      requestAnimationFrame(() => requestAnimationFrame(() => box.removeAttribute("data-snap")));
    }
  }, [pillClassName]);

  // after every render: the chosen item may have changed (a different render of the app's buttons)
  useIsoLayoutEffect(() => { place(true); });

  // a resize (the window, the text getting its font) puts the pill in place at once, without a slide
  React.useEffect(() => {
    const box = track.current;
    if (!box) return;
    const again = () => place(false);
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(again);
    watch?.observe(box);
    box.querySelectorAll("[data-slide-item]").forEach((el) => watch?.observe(el));
    window.addEventListener("resize", again);
    const pressed = () => { clickedAt.current = performance.now(); };
    box.addEventListener("click", pressed, true);
    box.addEventListener("keydown", pressed, true);
    document.fonts?.ready.then(again).catch(() => undefined);
    return () => { watch?.disconnect(); window.removeEventListener("resize", again); box.removeEventListener("click", pressed, true); box.removeEventListener("keydown", pressed, true); };
  }, [place, children]);

  return (
    <Tag ref={track as React.Ref<never>} className={className ? `dsl-track ${className}` : "dsl-track"} {...rest}>
      <style href="dsp-slide-track" precedence="default">{SLIDE_CSS}</style>
      <span className="dsl-clip" aria-hidden="true"><span ref={pill} className={pillClassName ? `dsl-pill ${pillClassName}` : "dsl-pill dsl-plain"} /></span>
      {children}
    </Tag>
  );
}
