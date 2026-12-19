// src/PictureLightbox.selftest.tsx
// Run: npx tsx src/PictureLightbox.selftest.tsx
// One picture opened from a card, in the shared viewer: the caption rule, the fallback shape, and that it is built on PictureModal (so it gets the guard, the shield, the close rules and the Escape rule).
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LIGHTBOX_FALLBACK_SIZE, PictureLightbox, lightboxCaption } from "./PictureLightbox";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };

ok("the caption is the credit and the size as it is (606 × 438 px)", lightboxCaption("Photograph: SAIL", { w: 606, h: 438 }) === "Photograph: SAIL · 606 × 438 px");
ok("with no credit it is the size alone; with no size yet it is the credit alone; with nothing it is empty", lightboxCaption(undefined, { w: 606, h: 438 }) === "606 × 438 px" && lightboxCaption("Photograph: SAIL", null) === "Photograph: SAIL" && lightboxCaption(undefined, null) === "");
ok("a picture that could not be loaded does not claim a size", lightboxCaption("Photograph: SAIL", { w: 4, h: 3 }, true) === "Photograph: SAIL" && LIGHTBOX_FALLBACK_SIZE.w === 4 && LIGHTBOX_FALLBACK_SIZE.h === 3);
ok("nothing to show draws nothing (and does not fail on the server)", renderToStaticMarkup(createElement(PictureLightbox, { picture: null, onClose: () => {} })) === "");
const src = readFileSync("src/PictureLightbox.tsx", "utf8");
ok("it is built on the shared PictureModal and writes no viewer of its own (no portal, no key handler, no px size)", /from "\.\/PictureModal"/.test(src) && !/createPortal|addEventListener\("keydown"/.test(src) && !/\d+px[^ ]*[;"}]/.test(src.replace(/`\$\{[^`]*px`/g, "")));
const modal = readFileSync("src/PictureModal.tsx", "utf8");
ok("the viewer keeps its Escape to itself: the layer is marked data-escape-own and the key is stopped before it reaches a window behind", /data-escape-own="true"/.test(modal) && /e\.key === "Escape"\) e\.nativeEvent\.stopPropagation\(\)/.test(modal));

console.log(`PictureLightbox: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
