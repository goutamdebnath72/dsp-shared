// src/truncationScroll.ts   (dsp-shared; browser only)
//
// THE ONE WAY EVERY CUT-OFF LABEL OF EVERY APP SHOWS ITS REST (rules: truncation.ts; speed: marqueeSlide.ts; mounted once per app by TruncationScroller.tsx).
// A label that shows "Pending Incidents (…" with an ellipsis ROTATES while the pointer is on its entry (a link, a button, a menu item, an option, a tab: for anything else, on the text itself) or the keyboard focus is on it: the text runs left at a steady, quick pace
// and, as its end leaves on the left, its first letter comes in again from the right, with no seam. When the pointer or the focus leaves, the label is the plain, still text again. A label that fits never moves; a person who asks for reduced motion gets no rotation.
// HOW, WITHOUT TOUCHING THE PAGE'S OWN ELEMENTS: a copy of the text (two copies, one turn apart) is drawn in a small fixed layer over the label, clipped to it and aligned to its letters, and the label's own letters are made invisible meanwhile by an attribute (never an inline style, so the
// framework that drew the label is not disturbed). The layer is for the eye only (aria-hidden); the plain text stays in the page. One animation frame loop follows the labels that are turning: it keeps each layer on its label (scrolling, resizing), and ends a turn when the pointer
// FREEZE (my request, 2027-01-02): to read the text at a place of its choosing, the person PRESSES the mouse button on the turning label: the text stops at that very moment and stays stopped for as long as the button is down (nothing, not even a page that redraws itself, may set it
// going meanwhile). On release it turns on again, if the pointer is still on the entry. A press that lasted HOLD_MS or more (and did not wander) was a hold, not a click: the click that follows it is swallowed, so a hold never opens the link or the row; a short click is never touched.
// One animation frame loop follows the labels that are turning: it keeps each layer on its label (scrolling, resizing), and ends a turn when the pointer
// and the focus have left the entry, the label has gone from the page, or the text now fits. Touch screens have no hover, so a finger does not start a turn.
import { marqueeDurationMs } from "./marqueeSlide";
import { LIVE_ATTR, TRUNCATION_ENTRY_SELECTOR, isCutOff, isHold, readableText } from "./truncation";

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
    freeze(); // while the button is down, nothing may set the text going again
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
    freeze();
    if (!place(t)) { end(label); return; }
    if (!frame) frame = requestAnimationFrame(tick);
  };

  const arrive = (target: EventTarget | null) => {
    if (!(target instanceof Element) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const found = labelsFor(target);
    if (found) for (const label of found.labels) begin(label, found.entry);
  };

  // a press on a turning label freezes it until the button is released; a press that was a hold is then not a click
  interface Press { target: Element; x0: number; y0: number; t0: number; moved: number }
  let press: Press | null = null;
  let swallow = false;
  const turnsOf = (target: Element) => Array.from(turns.values()).filter((t) => t.entry.contains(target));
  const freeze = () => {
    if (!press) return;
    for (const t of turnsOf(press.target)) if (t.animation.playState === "running") t.animation.pause();
  };
  const onMove = (e: PointerEvent) => { if (press) press.moved = Math.max(press.moved, Math.hypot(e.clientX - press.x0, e.clientY - press.y0)); };
  const noSelect = (e: Event) => e.preventDefault(); // a held press must not start selecting the letters of the row
  const release = (e: Event) => {
    const p = press;
    if (!p) return;
    press = null;
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", release, true);
    document.removeEventListener("pointercancel", release, true);
    document.removeEventListener("selectstart", noSelect, true);
    window.removeEventListener("blur", release);
    if (e.type === "pointerup" && isHold(performance.now() - p.t0, p.moved)) {
      swallow = true;
      window.setTimeout(() => { swallow = false; }, 400); // the click comes straight after the release; if none comes (the pointer slid off), the flag still goes
    }
    for (const t of turnsOf(p.target)) t.animation.play();
  };
  const onDown = (e: PointerEvent) => {
    if (press || e.button !== 0 || e.pointerType === "touch" || !(e.target instanceof Element) || !turnsOf(e.target).length) return;
    press = { target: e.target, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: 0 };
    freeze();
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerup", release, true);
    document.addEventListener("pointercancel", release, true);
    document.addEventListener("selectstart", noSelect, true);
    window.addEventListener("blur", release);
  };
  const onClick = (e: MouseEvent) => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); } };

  const onOver = (e: PointerEvent) => { if (e.pointerType !== "touch") arrive(e.target); };
  const onFocus = (e: FocusEvent) => { if (e.target instanceof Element && e.target.matches(":focus-visible")) arrive(e.target); };
  document.addEventListener("pointerover", onOver, { passive: true });
  document.addEventListener("focusin", onFocus);
  document.addEventListener("pointerdown", onDown, { passive: true });
  document.addEventListener("click", onClick, true);
  return () => {
    document.removeEventListener("pointerdown", onDown);
    document.removeEventListener("click", onClick, true);
    release(new Event("pointercancel"));
    document.removeEventListener("pointerover", onOver);
    document.removeEventListener("focusin", onFocus);
    if (frame) cancelAnimationFrame(frame);
    for (const label of Array.from(turns.keys())) end(label);
  };
}
