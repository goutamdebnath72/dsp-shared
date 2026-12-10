// src/truncationScroll.ts   (dsp-shared; browser only)
//
// THE ONE WAY EVERY CUT-OFF LABEL OF EVERY APP SHOWS ITS REST (rules: truncation.ts; speed: marqueeSlide.ts; mounted once per app by TruncationScroller.tsx).
// A label that shows "Pending Incidents (…" with an ellipsis ROTATES while the pointer is on its entry (a link, a button, a menu item, an option, a tab: for anything else, on the text itself) or the keyboard focus is on it: the text runs left at a steady, quick pace
// and, as its end leaves on the left, its first letter comes in again from the right, with no seam. When the pointer or the focus leaves, the label is the plain, still text again. A label that fits never moves; a person who asks for reduced motion gets no rotation.
// HOW, WITHOUT TOUCHING THE PAGE'S OWN ELEMENTS: a copy of the text (two copies, one turn apart) is drawn in a small fixed layer over the label, clipped to it and aligned to its letters, and the label's own letters are made invisible meanwhile by an attribute (never an inline style, so the
// framework that drew the label is not disturbed). The layer is for the eye only (aria-hidden); the plain text stays in the page. One animation frame loop follows the labels that are turning: it keeps each layer on its label (scrolling, resizing), and ends a turn when the pointer
// and the focus have left the entry, the label has gone from the page, or the text now fits. Touch screens have no hover, so a finger does not start a turn.
import { marqueeDurationMs } from "./marqueeSlide";
import { LIVE_ATTR, TRUNCATION_ENTRY_SELECTOR, isCutOff, readableText } from "./truncation";

const FADE = "linear-gradient(to right, transparent, black 0.9rem, black calc(100% - 0.9rem), transparent)";
const MEDIA = "svg,img,canvas,video,input,select,textarea";

interface Turn {
  label: HTMLElement;
  entry: Element;
  layer: HTMLElement;
  animation: Animation;
}

const factsOf = (el: HTMLElement) => {
  const cs = getComputedStyle(el);
  return { textOverflow: cs.textOverflow, overflowX: cs.overflowX, whiteSpace: cs.whiteSpace, display: cs.display, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
};

/** The cut-off labels that turn for a pointer or focus arriving at `target`: all the cut-off labels inside its entry (a link, a button, a menu item ...), or, with no entry, the cut-off text at or above the target. */
function labelsFor(target: Element): { entry: Element; labels: HTMLElement[] } | null {
  const entry = target.closest(TRUNCATION_ENTRY_SELECTOR);
  if (entry) {
    const inside = [entry, ...Array.from(entry.querySelectorAll("*"))].slice(0, 120).filter((n): n is HTMLElement => n instanceof HTMLElement && isCutOff(factsOf(n)));
    return inside.length ? { entry, labels: inside } : null;
  }
  for (let n: Element | null = target, depth = 0; n && n !== document.body && depth < 6; n = n.parentElement, depth++) {
    if (n instanceof HTMLElement && isCutOff(factsOf(n))) return { entry: n, labels: [n] };
  }
  return null;
}

const stillWanted = (entry: Element): boolean => entry.matches(":hover") || entry.matches(":focus-visible") || entry.querySelector(":focus-visible") !== null;

/** Installs the whole thing on the document; returns the function that removes it again. */
export function startTruncationScroll(): () => void {
  const turns = new Map<HTMLElement, Turn>();
  let frame = 0;

  const place = (t: Turn): boolean => {
    const { label, layer } = t;
    if (!label.isConnected) return false;
    const r = label.getBoundingClientRect();
    const cs = getComputedStyle(label);
    const left = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    const top = r.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop);
    layer.style.left = `${left}px`;
    layer.style.top = `${top}px`;
    layer.style.width = `${label.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)}px`;
    layer.style.height = `${label.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)}px`;
    return true;
  };

  const end = (label: HTMLElement) => {
    const t = turns.get(label);
    if (!t) return;
    t.animation.cancel();
    t.layer.remove();
    label.removeAttribute(LIVE_ATTR);
    turns.delete(label);
  };

  const tick = () => {
    frame = 0;
    for (const t of Array.from(turns.values())) {
      if (!t.label.isConnected || !t.entry.isConnected || !stillWanted(t.entry) || !place(t)) end(t.label);
    }
    if (turns.size) frame = requestAnimationFrame(tick);
  };

  const begin = (label: HTMLElement, entry: Element) => {
    if (turns.has(label)) return;
    if (label.querySelector(MEDIA)) return; // a label with a picture or a field inside cannot be redrawn from its text
    const text = readableText(label.textContent);
    if (!text) return;
    const cs = getComputedStyle(label);
    const layer = document.createElement("div");
    layer.setAttribute("aria-hidden", "true");
    const s = layer.style;
    s.position = "fixed"; s.overflow = "hidden"; s.pointerEvents = "none"; s.zIndex = "2147483000"; s.whiteSpace = "nowrap";
    s.color = cs.color; s.fontFamily = cs.fontFamily; s.fontSize = cs.fontSize; s.fontWeight = cs.fontWeight; s.fontStyle = cs.fontStyle; s.fontVariantNumeric = cs.fontVariantNumeric;
    s.letterSpacing = cs.letterSpacing; s.lineHeight = cs.lineHeight; s.textTransform = cs.textTransform;
    s.maskImage = FADE; s.setProperty("-webkit-mask-image", FADE);
    const track = document.createElement("span");
    track.style.cssText = "display:flex;width:max-content;height:100%;white-space:nowrap;will-change:transform";
    const copy = document.createElement("span");
    copy.style.paddingRight = "2em";
    copy.textContent = text;
    const again = copy.cloneNode(true) as HTMLElement;
    track.append(copy, again);
    layer.append(track);
    document.body.append(layer);
    // the colour is read BEFORE the letters are hidden
    label.setAttribute(LIVE_ATTR, "");
    const turn = copy.getBoundingClientRect().width;
    const t: Turn = { label, entry, layer, animation: track.animate([{ transform: "translateX(0)" }, { transform: `translateX(${-turn}px)` }], { duration: marqueeDurationMs(turn) || 1, iterations: Infinity, easing: "linear" }) };
    turns.set(label, t);
    if (!place(t)) { end(label); return; }
    if (!frame) frame = requestAnimationFrame(tick);
  };

  const arrive = (target: EventTarget | null) => {
    if (!(target instanceof Element) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const found = labelsFor(target);
    if (found) for (const label of found.labels) begin(label, found.entry);
  };

  const onOver = (e: PointerEvent) => { if (e.pointerType !== "touch") arrive(e.target); };
  const onFocus = (e: FocusEvent) => { if (e.target instanceof Element && e.target.matches(":focus-visible")) arrive(e.target); };
  document.addEventListener("pointerover", onOver, { passive: true });
  document.addEventListener("focusin", onFocus);
  return () => {
    document.removeEventListener("pointerover", onOver);
    document.removeEventListener("focusin", onFocus);
    if (frame) cancelAnimationFrame(frame);
    for (const label of Array.from(turns.keys())) end(label);
  };
}
