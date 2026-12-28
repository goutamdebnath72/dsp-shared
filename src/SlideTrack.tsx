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
// The pill lives in a clip box (.dsl-clip) the size of the row's content, so its flight past the first or the last item stops at the row's edge.
// Exports: default SlideTrack, SLIDE_SELECTOR.

import * as React from "react";
import { SLIDE_CSS } from "./slidePillCss";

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
  const last = React.useRef<{ item: Element | null; centre: number; key: string }>({ item: null, centre: 0, key: "" });

  const place = React.useCallback((slide: boolean) => {
    const box = track.current;
    const bar = pill.current;
    if (!box || !bar) return;
    const item = box.querySelector(SLIDE_SELECTOR);
    if (!item) { box.removeAttribute("data-ready"); last.current = { item: null, centre: 0, key: "" }; return; }
    const rem = rootRem();
    const b = box.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    if (!r.width) return; // hidden for now (a closed panel): measured again when it shows
    const left = (r.left - b.left - box.clientLeft + box.scrollLeft) / rem;
    const top = (r.top - b.top - box.clientTop + box.scrollTop) / rem;
    const right = (box.clientWidth - (r.right - b.left - box.clientLeft + box.scrollLeft)) / rem;
    const bottom = (box.clientHeight - (r.bottom - b.top - box.clientTop + box.scrollTop)) / rem;
    const centre = left + (r.width / rem) / 2;
    // the pill flies a little past the target and must not leave the row (it would hang over the border at the first and the last item): the clip box is as big as the row's whole content, also when the row scrolls
    const cw = `${(box.scrollWidth / rem).toFixed(3)}rem`, ch = `${(box.scrollHeight / rem).toFixed(3)}rem`;
    if (box.style.getPropertyValue("--dsl-cw") !== cw) box.style.setProperty("--dsl-cw", cw);
    if (box.style.getPropertyValue("--dsl-ch") !== ch) box.style.setProperty("--dsl-ch", ch);
    // nothing changed since the last time (the observers call once when they start looking): leave the pill alone, a slide in flight must not be cut
    const key = [left, top, right, bottom].map((n) => n.toFixed(3)).join("|");
    if (last.current.item === item && last.current.key === key) return;
    const moved = last.current.item !== null && last.current.item !== item;
    if (!slide || !box.hasAttribute("data-ready")) box.setAttribute("data-snap", "");
    else box.removeAttribute("data-snap");
    if (moved) box.setAttribute("data-dir", centre >= last.current.centre ? "right" : "left");
    const set = (k: string, v: number) => bar.style.setProperty(k, `${v.toFixed(4)}rem`);
    set("--dsl-l", left); set("--dsl-r", right); set("--dsl-t", top); set("--dsl-b", bottom);
    bar.className = `dsl-pill${pillClassName ? ` ${pillClassName}` : ""}${(item as HTMLElement).dataset.slidePill ? ` ${(item as HTMLElement).dataset.slidePill}` : ""}`;
    last.current = { item, centre, key };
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
    document.fonts?.ready.then(again).catch(() => undefined);
    return () => { watch?.disconnect(); window.removeEventListener("resize", again); };
  }, [place, children]);

  return (
    <Tag ref={track as React.Ref<never>} className={className ? `dsl-track ${className}` : "dsl-track"} {...rest}>
      <style href="dsp-slide-track" precedence="default">{SLIDE_CSS}</style>
      <span className="dsl-clip" aria-hidden="true"><span ref={pill} className="dsl-pill" /></span>
      {children}
    </Tag>
  );
}
