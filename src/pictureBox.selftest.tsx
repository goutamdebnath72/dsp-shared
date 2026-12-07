// src/pictureBox.selftest.tsx
// Run: npx tsx src/pictureBox.selftest.tsx
// The size of an enlarged picture: its own shape always, as large as the window allows, enlarged at most maxScale times; and the modal that uses it (it is drawn only while open, in a layer above the page, closable in four ways).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { hasPictureSize, pictureBoxStyle, pictureBoxWidth } from "./pictureBox";
import { PictureModal, PICTURE_MODAL_HINT } from "./PictureModal";
import { isGuardedElement } from "./pictureGuard";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };

// the CSS is evaluated here the way the browser does, for a given window
function px(css: string, vw: number, vh: number, rem = 16): number {
  const e = css.replace(/calc\(/g, "(").replace(/(\d+(?:\.\d+)?)vw/g, (_, n) => String(vw * Number(n) / 100)).replace(/(\d+(?:\.\d+)?)dvh/g, (_, n) => String(vh * Number(n) / 100)).replace(/(\d+(?:\.\d+)?)rem/g, (_, n) => String(rem * Number(n))).replace(/(\d+(?:\.\d+)?)px/g, "$1").replace(/min\(/g, "Math.min(");
  return Function(`return (${e})`)() as number;
}
const w = (iw: number, ih: number, vw: number, vh: number, o = {}) => px(pictureBoxWidth(iw, ih, o), vw, vh);

ok("a wide screenshot on a wide screen is limited by the screen's height, and keeps its shape (1600 x 900 in a 1920 x 1080 window)", Math.abs(w(1600, 900, 1920, 1080) - (1080 - 128) * (1600 / 900)) < 0.01);
ok("it never exceeds the window's width less the margins", w(2000, 500, 800, 1200) <= 800 - 32 + 0.001);
ok("a small picture is enlarged to at most twice its own size by default (600 wide shows at most 1200)", w(600, 400, 3000, 3000) === 1200);
ok("maxScale 1 never shows it above its real size; maxScale 3 allows three times", w(600, 400, 3000, 3000, { maxScale: 1 }) === 600 && w(600, 400, 3000, 3000, { maxScale: 3 }) === 1800);
ok("a tall picture (phone screenshot 400 x 900) is limited by the height of a window: its width times 900/400 never exceeds the height left", (() => { const x = w(400, 900, 1920, 1000); return Math.abs(x * (900 / 400) - (1000 - 128)) < 0.01; })());
ok("the height left is the window's height less the room for the title and caption (reserveRem), so the picture and its lines always fit one screen", (() => { const x = w(400, 900, 1920, 1000, { reserveRem: 10 }); return Math.abs(x * (900 / 400) - (1000 - 160)) < 0.01; })());
ok("the box takes the picture's own aspect ratio, so that nothing put in it can be squeezed or stretched", pictureBoxStyle(1600, 900).aspectRatio === "1600 / 900" && pictureBoxStyle(400, 900).aspectRatio === "400 / 900");
ok("an unknown size (0, NaN) gives a plain full-width box and no ratio, never a broken style", !hasPictureSize(0, 10) && !hasPictureSize(NaN, 10) && !("aspectRatio" in pictureBoxStyle(0, 0)) && /100vw/.test(String(pictureBoxStyle(NaN, 1).width)));
ok("the sizes follow the window (rem and viewport units), not fixed pixels: the same picture is larger in a larger window and smaller in a smaller one", w(1600, 900, 1920, 1080) > w(1600, 900, 1280, 720) && w(1600, 900, 1280, 720) > w(1600, 900, 800, 600));

// the modal
const base = { width: 1600, height: 900, onOpenChange: () => {} };
const shut = renderToStaticMarkup(createElement(PictureModal, { ...base, open: false, title: "Step 1", children: createElement("img", { src: "/a.jpg", alt: "a" }) }));
ok("a closed modal draws nothing: the picture is not even asked for", shut === "" || !/<img/.test(shut));
ok("the hint says how to close, and a picture inside the modal is a guarded picture", PICTURE_MODAL_HINT === "Click the picture to close" && isGuardedElement({ tagName: "DIV", closest: (s: string) => (/data-photo/.test(s) ? {} : null) }));

console.log(`pictureBox: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
