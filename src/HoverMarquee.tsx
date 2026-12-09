"use client";

// src/HoverMarquee.tsx   (dsp-shared: the ONE copy, for every app's menus)
//
// A LABEL THAT IS TOO LONG FOR ITS BOX shows "Pending Incidents (…" as usual. While the pointer is on the menu entry (or the keyboard is on it) the text ROTATES: it runs left at a steady, quick pace and, as its end leaves on the left, its
// first letter comes in again from the right, and so on for as long as the pointer stays. When the pointer leaves, the label is the plain, still text again. A label that fits never moves.
// The moving copy is for the eye only (aria-hidden); the plain text stays in the page, so a screen reader and the ellipsis are those of the plain text. A person who asks for reduced motion gets no rotation.
// HOW TO USE: put it where the text was, inside the entry (a button or a link) that has the Tailwind class `group`: the pointer or the focus on the ENTRY starts the turn, not only on the words. `className` is for the text's own look.
// Needs in the app: nothing else (the turn is a Web Animation, so no style sheet is involved). Import: import HoverMarquee from "dsp-shared/HoverMarquee";
import * as React from "react";
import { marqueeDurationMs, marqueeOverflows } from "./marqueeSlide";

const FADE = "linear-gradient(to right, transparent, black 0.9rem, black calc(100% - 0.9rem), transparent)";

export default function HoverMarquee({ children, className = "" }: { children: string; className?: string }) {
  const box = React.useRef<HTMLSpanElement>(null);
  const plain = React.useRef<HTMLSpanElement>(null);
  const track = React.useRef<HTMLSpanElement>(null);
  const copy = React.useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = React.useState(false);
  const [turning, setTurning] = React.useState(false);

  // does the text fit? I measure the text itself (a Range), not the box's scroll width
  React.useLayoutEffect(() => {
    const el = plain.current;
    if (!el) return;
    const measure = () => {
      const range = document.createRange();
      range.selectNodeContents(el);
      setOverflows(marqueeOverflows(range.getBoundingClientRect().width, el.getBoundingClientRect().width));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [children]);

  // the entry (the nearest `group`) decides: the pointer or the keyboard focus on it starts the turn, leaving it stops it
  React.useEffect(() => {
    const entry = box.current?.closest(".group");
    if (!entry || !overflows || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = () => setTurning(true);
    const stop = () => setTurning(false);
    const focusIn = () => { if (entry.matches(":focus-visible")) setTurning(true); };
    entry.addEventListener("pointerenter", start);
    entry.addEventListener("pointerleave", stop);
    entry.addEventListener("focusin", focusIn);
    entry.addEventListener("focusout", stop);
    return () => {
      entry.removeEventListener("pointerenter", start);
      entry.removeEventListener("pointerleave", stop);
      entry.removeEventListener("focusin", focusIn);
      entry.removeEventListener("focusout", stop);
      setTurning(false);
    };
  }, [overflows]);

  // one turn = the width of one copy (the text and the gap after it): when the track has moved by that much, it looks exactly as it did at the start, so the loop has no seam
  React.useLayoutEffect(() => {
    if (!turning || !track.current || !copy.current) return;
    const turn = copy.current.getBoundingClientRect().width;
    const animation = track.current.animate([{ transform: "translateX(0)" }, { transform: `translateX(${-turn}px)` }], { duration: marqueeDurationMs(turn), iterations: Infinity, easing: "linear" });
    return () => animation.cancel();
  }, [turning, children]);

  return (
    <span ref={box} style={turning ? { maskImage: FADE, WebkitMaskImage: FADE } : undefined} className={`relative block min-w-0 truncate ${className}`}>
      <span ref={plain} className={`block truncate ${turning ? "invisible" : ""}`}>{children}</span>
      {turning && (
        <span ref={track} aria-hidden className="absolute inset-y-0 left-0 flex w-max whitespace-nowrap will-change-transform">
          <span ref={copy} className="pr-8">{children}</span>
          <span className="pr-8">{children}</span>
        </span>
      )}
    </span>
  );
}
