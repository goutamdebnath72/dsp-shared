// src/ModalCloseX.selftest.tsx   Run: npx tsx src/ModalCloseX.selftest.tsx   (also in npm test)
// The shared close cross of every modal: the measured proportions, the class names that spell them, and the plain facts of the mark (two lines, flat ends, no circle, rem and fractions only).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Dialog as RadixDialog } from "radix-ui";
import { readFileSync } from "node:fs";
import ModalCloseX, { MODAL_X, MODAL_X_FRAME_STYLE, MODAL_X_ROOM, ModalCross, ModalXFrame, modalXRem, modalXSize } from "./ModalCloseX";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else { fail++; console.log("FAIL", name, detail ?? ""); } };

const html = renderToStaticMarkup(createElement(ModalXFrame, { style: { width: "40rem" }, children: createElement(RadixDialog.Root, { open: true, children: createElement(ModalCloseX, { label: "Close the picture" }) }) }));
const src = readFileSync(new URL("./ModalCloseX.tsx", import.meta.url), "utf8");

ok("the cross is a button named for screen readers", /<button[^>]*aria-label="Close the picture"/.test(html), html);
ok("it is two lines at the corners of a square (a cross at exactly 45 degrees) and nothing else: no circle, no rectangle, no path", (html.match(/<line /g) ?? []).length === 2 && !/<circle|<rect|<path/.test(html) && html.includes('x1="0" y1="0" x2="100" y2="100"') && html.includes('x1="100" y1="0" x2="0" y2="100"'), html);
ok("the ends are flat (butt), the lines keep their screen thickness, never under 1px", html.includes('stroke-linecap="butt"') && html.includes('vector-effect="non-scaling-stroke"') && /stroke-width:max\(1px,/.test(html), html);
ok("the frame measures the modal's width for the cross", html.includes("container-type:inline-size"), html);
ok("the size follows the modal: a share of its width between 1.25rem and 2.75rem", modalXSize() === "clamp(1.25rem, 4.2cqw, 2.75rem)" && html.includes("clamp(1.25rem, 4.2cqw, 2.75rem)"), modalXSize());
ok("the measured proportions are those of the reference: gap 1.45, rise 0.56, line 0.032", MODAL_X.gap === 1.45 && MODAL_X.rise === 0.56 && MODAL_X.stroke === 0.032);
// the class names spell the same numbers as MODAL_X (Tailwind reads class names as written)
ok("the size for a box that cannot measure itself is the same share, between the same limits (a 20rem window: the smallest; 40rem: 1.68rem; 90rem: the largest)", modalXRem(20) === 1.25 && Math.abs(modalXRem(40) - 1.68) < 1e-9 && modalXRem(90) === 2.75);
ok("a frame may set its own size (--modal-x) and the cross uses it", html.includes("var(--modal-x, clamp(1.25rem, 4.2cqw, 2.75rem))"), html);
const plain = renderToStaticMarkup(createElement(ModalCross, { place: "outside-inside", onClick: () => {} }));
ok("a window of words has its cross inside the corner in ink colour on a narrow window and outside in white on a wide one", plain.includes("text-ink") && plain.includes("lg:text-white") && plain.includes("right-[calc(var(--mx)*0.7)]"), plain);
ok("a drawer's cross is inside at every width", !renderToStaticMarkup(createElement(ModalCross, { place: "inside" })).includes("lg:"));
ok("the outside place in the classes is the gap and the rise of MODAL_X (right = -(gap + 1) crosses, top = -rise crosses)", html.includes(`lg:right-[calc(var(--mx)*-${MODAL_X.gap + 1})]`) && html.includes(`lg:top-[calc(var(--mx)*-${MODAL_X.rise})]`), html);
ok("the place above the corner (narrow windows) is the cross plus its gap above the top edge", html.includes(`top-[calc(var(--mx)*-${1 + MODAL_X.cornerGap})]`) && html.includes("right-0"), html);
ok("white on the dark layer, with no background of its own", html.includes("text-white") && !/\sbg-/.test(html.replace(/before:[^ "]*/g, "")), html);
ok("no fixed px size anywhere but the 1px hairline", !/(^|[^\d.])(?!1px)\d+(\.\d+)?px/.test(src.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/max\(1px/g, "max(")), "");

ok("the frame style and the room a wide window leaves are written once for windows that are not Radix dialogs", MODAL_X_FRAME_STYLE.containerType === "inline-size" && MODAL_X_ROOM === "calc(100vw - 14.5rem)");
ok("an adaptive cross (a window on the page itself) is white in difference mode: white over a dark part of the page, black over a light part", (() => { const a = renderToStaticMarkup(createElement(ModalCross, { adaptive: true })); const n = renderToStaticMarkup(createElement(ModalCross, {})); return a.includes("mix-blend-difference") && a.includes("!text-white") && !n.includes("mix-blend-difference"); })());
console.log(`ModalCloseX selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
