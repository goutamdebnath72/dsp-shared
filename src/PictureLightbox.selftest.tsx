// src/PictureLightbox.selftest.tsx
// Run: npx tsx src/PictureLightbox.selftest.tsx
// One picture opened from a card or a list, in the shared viewer, with the other pictures of its set one arrow away (no work on the page): the opener marks, reading the set, the caption, and that it is built on PictureModal.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LIGHTBOX_FALLBACK_SIZE, PictureLightbox, lightboxCaption, lightboxOpener, lightboxSet, readLightboxSet, type LightboxPicture } from "./PictureLightbox";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };

ok("the caption is the credit and the size as it is (606 × 438 px)", lightboxCaption("Photograph: SAIL", { w: 606, h: 438 }) === "Photograph: SAIL · 606 × 438 px");
ok("with no credit it is the size alone; with no size yet it is the credit alone; with nothing it is empty", lightboxCaption(undefined, { w: 606, h: 438 }) === "606 × 438 px" && lightboxCaption("Photograph: SAIL", null) === "Photograph: SAIL" && lightboxCaption(undefined, null) === "");
ok("a picture that could not be loaded does not claim a size", lightboxCaption("Photograph: SAIL", { w: 4, h: 3 }, true) === "Photograph: SAIL" && LIGHTBOX_FALLBACK_SIZE.w === 4 && LIGHTBOX_FALLBACK_SIZE.h === 3);
ok("nothing to show draws nothing (and does not fail on the server)", renderToStaticMarkup(createElement(PictureLightbox, { picture: null, onClose: () => {} })) === "");

// the set: openers carry their picture, the viewer reads them in page order
const pics: LightboxPicture[] = [1, 2, 3].map((n) => ({ src: `/p${n}.jpg`, alt: `alt ${n}`, title: `Title ${n}`, tag: n === 2 ? "1960" : null, credit: n === 3 ? "SAIL" : undefined }));
const el = (attrs: Record<string, string>) => ({ getAttribute: (k: string) => attrs[k] ?? null });
const page = { querySelectorAll: () => [el(lightboxOpener(pics[0])), el(lightboxOpener(pics[1])), el(lightboxOpener(pics[2], "other")), el(lightboxOpener(pics[2])), el(lightboxOpener(pics[0]))] };
const found = readLightboxSet(page);
ok("the set is every opener of the default group in page order, a picture once (a repeated address is not counted twice)", found.map((p) => p.src).join() === "/p1.jpg,/p2.jpg,/p3.jpg" && found[1].tag === "1960" && found[2].credit === "SAIL" && found[0].title === "Title 1");
ok("a named group is a set of its own", readLightboxSet(page, "other").map((p) => p.src).join() === "/p3.jpg");
const here = lightboxSet(found, pics[1]);
ok("the opened picture stands at its place in the set (2 of 3)", here.index === 1 && here.items.length === 3);
ok("a picture that is not among the page's openers is shown alone (no arrows)", lightboxSet(found, { src: "/x.jpg", alt: "", title: "" }).items.length === 1 && lightboxSet([], pics[0]).index === 0);
ok("an opener's marks do not leave out the address, and leave out a tag or credit that is not there", lightboxOpener(pics[0])["data-lightbox-src"] === "/p1.jpg" && !("data-lightbox-tag" in lightboxOpener(pics[0])) && lightboxOpener(pics[1])["data-lightbox-tag"] === "1960");

const src = readFileSync("src/PictureLightbox.tsx", "utf8");
ok("it is built on the shared PictureModal and its series (arrows, the ← → keys, the count) and writes no viewer of its own (no portal, no key handler, no px size)", /from "\.\/PictureModal"/.test(src) && /series=\{count > 1/.test(src) && !/createPortal|addEventListener\("keydown"/.test(src) && !/\d+px[^ ]*[;"}]/.test(src.replace(/`\$\{[^`]*px`/g, "")));
ok("a step keeps the viewer open (the old shape stays until the new size is known) and loads the next and the one before ahead", /ready\.current/.test(src) && /new Image\(\)\.src = n\.src/.test(src));
const modal = readFileSync("src/PictureModal.tsx", "utf8");
ok("the viewer keeps its Escape to itself: the layer is marked data-escape-own and the key is stopped before it reaches a window behind", /data-escape-own="true"/.test(modal) && /e\.key === "Escape"\) e\.nativeEvent\.stopPropagation\(\)/.test(modal));

console.log(`PictureLightbox: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
