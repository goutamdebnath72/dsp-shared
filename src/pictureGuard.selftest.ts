// src/pictureGuard.selftest.ts
// Run: npm test      (or: npx tsx src/pictureGuard.selftest.ts)
// The one rule of the three apps: no picture or icon can be saved, downloaded or printed. Which elements are guarded, when a picture's address is answered, what is printed, and what the guard puts on the page.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ImageGuard from "./ImageGuard";
import { IMAGE_GUARD_CSS, PICTURE_COVERED_ATTR, imageFetchAllowed, isGuardedElement, pictureRouteAllowed, refusePicture } from "./pictureGuard";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const h = (o: Record<string, string>) => new Headers(o);
const el = (tagName: string, inFrame = false) => ({ tagName, closest: (s: string) => (inFrame && /data-photo/.test(s) ? {} : null) });

ok("a picture's or icon's elements are guarded: img, canvas, picture, video, svg (any case)", ["IMG", "img", "CANVAS", "PICTURE", "VIDEO", "SVG", "svg"].every((t) => isGuardedElement(el(t))));
ok("so is anything inside a picture's frame; a plain paragraph or button is not", isGuardedElement(el("SPAN", true)) && !isGuardedElement(el("P")) && !isGuardedElement(el("BUTTON")) && !isGuardedElement(null) && !isGuardedElement({}));
ok("a public picture file loaded into a page is answered; one opened on its own (document, empty, iframe) is not; a request that says nothing is not refused here", imageFetchAllowed(h({ "sec-fetch-dest": "image" })) && !imageFetchAllowed(h({ "sec-fetch-dest": "document" })) && !imageFetchAllowed(h({ "sec-fetch-dest": "empty" })) && !imageFetchAllowed(h({ "sec-fetch-dest": "iframe" })) && imageFetchAllowed(h({})));
ok("a picture route is answered to a page that shows it and to the app's own script, and refused to a navigation (typed address, new tab, frame, embed)", pictureRouteAllowed(h({ "sec-fetch-dest": "image" })) && pictureRouteAllowed(h({ "sec-fetch-dest": "empty" })) && pictureRouteAllowed(h({})) && ["document", "iframe", "frame", "embed", "object", "DOCUMENT"].every((d) => !pictureRouteAllowed(h({ "sec-fetch-dest": d }))));
const no = refusePicture();
ok("the refusal is a 403 that no cache keeps", no.status === 403 && /no-store/.test(no.headers.get("cache-control") ?? ""));
ok("the style: nothing is dragged, selected or long-pressed, and Print / Save as PDF leaves out every picture, icon, canvas, video, embed and every background picture", /-webkit-user-drag:none/.test(IMAGE_GUARD_CSS) && /-webkit-touch-callout:none/.test(IMAGE_GUARD_CSS) && /@media print\{img,picture,canvas,video,svg,object,embed\{display:none!important\}\*\{background-image:none!important\}\}/.test(IMAGE_GUARD_CSS));
const html = renderToStaticMarkup(createElement(ImageGuard));
ok("the guard puts that style on the page by itself (no app needs a rule in its stylesheet)", /^<style data-image-guard="true">/.test(html) && html.includes("@media print"));
const guard = readFileSync("src/ImageGuard.tsx", "utf8");
ok("the guard refuses the right-click menu and the drag in the capture phase on the whole document, and cleans up after itself", /addEventListener\("contextmenu", refuse, true\)/.test(guard) && /addEventListener\("dragstart", refuse, true\)/.test(guard) && /removeEventListener\("contextmenu"/.test(guard) && /removeEventListener\("dragstart"/.test(guard));

ok("every picture of the page is hidden by one attribute on <html> (img, picture, canvas, video, inline background pictures), with a notice, and the rule uses rem only", IMAGE_GUARD_CSS.includes(`html[${PICTURE_COVERED_ATTR}] :is(img,picture,canvas,video,[style*="background-image"]){visibility:hidden!important}`) && IMAGE_GUARD_CSS.includes(`html[${PICTURE_COVERED_ATTR}]::after`) && !/\d+px/.test(IMAGE_GUARD_CSS) && PICTURE_COVERED_ATTR === "data-picture-covered");
ok("the guard sets and removes that attribute from the capture shield, without overwriting the clipboard, and removes it when it unmounts", /useCaptureShield\(true, false\)/.test(guard) && /setAttribute\(PICTURE_COVERED_ATTR/.test(guard) && /removeAttribute\(PICTURE_COVERED_ATTR\)/.test(guard));
console.log(`pictureGuard: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
