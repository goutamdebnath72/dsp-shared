// src/pictureGuard.ts   (dsp-shared)
//
// THE ONE RULE FOR EVERY APP (dsp-intranet, ESS, IMS): no picture or icon can be saved, downloaded or printed from the app. It is written HERE, once; the apps only mount ImageGuard and call these helpers.
// What a web page can and cannot do:
//   * CAN: refuse the browser's own ways of saving a picture: the right-click menu (Save image as, Copy image, Open image in new tab), dragging it out, selecting it, the long-press menu on a phone, "Print / Save as PDF" (no picture, icon or
//     background picture is printed), and opening the picture's own address on its own (the server answers only a request that comes from a page showing the picture: `Sec-Fetch-Dest: image`, or from the app's own script for the person's own
//     picture). Icons count as pictures: an inline <svg> is guarded the same way.
//   * CANNOT: stop a screenshot, a photograph of the screen, or someone who reads the network traffic with the browser's developer tools. No website can; this keeps the casual routes shut, not those.
// The parts: ImageGuard.tsx (the browser side, mounted once in the root layout: events and IMAGE_GUARD_CSS), imageFetchAllowed (the proxy of IMS and ESS, the middleware of the intranet: public picture files),
// pictureRouteAllowed (every API route that answers with a picture or a page of a document as a picture), and refusePicture (the answer). Pure helpers, no React.

/** These are the elements that show a picture: I refuse a right-click, a drag or a long press on them. */
export const GUARDED_TAGS: ReadonlySet<string> = new Set(["IMG", "CANVAS", "PICTURE", "VIDEO", "SVG"]);

/** Is this the element of a picture (the element itself, or one inside a picture's frame marked `data-photo`)? */
export function isGuardedElement(el: { tagName?: string; closest?: (selector: string) => unknown } | null | undefined): boolean {
  if (!el || typeof el.tagName !== "string") return false;
  if (GUARDED_TAGS.has(el.tagName.toUpperCase())) return true;
  return typeof el.closest === "function" && !!el.closest("[data-photo], [data-photo-open], [data-doc-page-view]");
}

/**
 * May this request for a PUBLIC PICTURE FILE be answered? A browser that loads a picture into a page says so (`Sec-Fetch-Dest: image`); one that was asked to OPEN the picture on its own (the address typed, "Open image in new tab",
 * "Save link as", a download) says `document` or `empty`, and I refuse it. A request that says nothing (an old browser, a program) is not refused here: the browser side still applies, and nothing can be done against a program.
 */
export function imageFetchAllowed(headers: { get(name: string): string | null }): boolean {
  const dest = (headers.get("sec-fetch-dest") ?? "").toLowerCase();
  return dest === "" || dest === "image";
}

/** Where a browser says a request is a NAVIGATION: the address typed, a link or "Open image in new tab" (document), a frame, an embed. */
const NAVIGATION = new Set(["document", "iframe", "frame", "embed", "object"]);

/**
 * May this request to an API ROUTE THAT ANSWERS WITH A PICTURE be answered? It is refused when the browser says it is a navigation (the address typed or opened in a new tab, a frame, an embed): the picture is then opened on its own, and from there
 * it can be saved. It is answered when a page loads it as a picture (`image`) and when the app's own script asks for it (`empty`: the avatar hook turns the answer into a local picture). Unlike imageFetchAllowed, which is for the public picture files
 * and refuses `empty` too.
 */
export function pictureRouteAllowed(headers: { get(name: string): string | null }): boolean {
  return !NAVIGATION.has((headers.get("sec-fetch-dest") ?? "").toLowerCase());
}

/** The answer to a refused request for a picture: 403, a plain sentence, kept by no cache. */
export function refusePicture(): Response {
  return new Response("Pictures on this site are shown in its pages only.", { status: 403, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
}

/**
 * The style side of the rule, put on every page by ImageGuard: a picture or an icon cannot be dragged out, selected or long-pressed into a menu, and "Print / Save as PDF" leaves out every picture, icon, canvas, video and every background
 * picture (a gradient is a background picture too; the printed page is plain).
 */
/** The attribute ImageGuard puts on <html> while every picture of the page must be hidden (the window is not the active one, a screenshot shortcut was pressed). My rule, 2026-12-19: ALL pictures, not only the guide diagrams. */
export const PICTURE_COVERED_ATTR = "data-picture-covered";

export const IMAGE_GUARD_CSS = `img,canvas,video,svg{-webkit-user-drag:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
@media print{img,picture,canvas,video,svg,object,embed{display:none!important}*{background-image:none!important}}
html[${PICTURE_COVERED_ATTR}] :is(img,picture,canvas,video,[style*="background-image"]){visibility:hidden!important}
html[${PICTURE_COVERED_ATTR}]::after{content:"Pictures are hidden while this window is not the active one.";position:fixed;left:50%;bottom:1.5rem;transform:translateX(-50%);z-index:2147483647;max-width:90vw;padding:0.5rem 1rem;border-radius:999rem;background:#0f172a;color:#fff;font:600 0.875rem/1.25rem system-ui,sans-serif;pointer-events:none}`;
