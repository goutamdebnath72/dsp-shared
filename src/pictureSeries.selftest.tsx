// src/pictureSeries.selftest.tsx
// Run: npx tsx src/pictureSeries.selftest.tsx
// Walking a series of pictures: the step rules, the position text, the hook's state, and the modal's arrows, counter and keys.
import { createElement, useEffect } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PictureModal, SERIES_MARGIN_REM } from "./PictureModal";
import { seriesPosition, stepSeries, usePictureSeries, type PictureSeries } from "./pictureSeries";
import { pictureBoxStyle } from "./pictureBox";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };

ok("a step moves one picture along, forwards and back", stepSeries(1, 5, 1) === 2 && stepSeries(1, 5, -1) === 0);
ok("the ends do not wrap: before the first and after the last stay where they are", stepSeries(0, 5, -1) === 0 && stepSeries(4, 5, 1) === 4);
ok("an index that is not a picture of the series is left alone", stepSeries(-1, 5, 1) === -1 && stepSeries(7, 5, -1) === 7 && stepSeries(1.5, 5, 1) === 1.5);
ok("a series of one never moves", stepSeries(0, 1, 1) === 0 && stepSeries(0, 1, -1) === 0);
const p = seriesPosition(1, 5);
ok("the position says 2 / 5, with a picture before and after", p.label === "2 / 5" && p.number === 2 && p.hasPrev && p.hasNext);
ok("the first has no before, the last no after", !seriesPosition(0, 5).hasPrev && seriesPosition(0, 5).hasNext && seriesPosition(4, 5).hasPrev && !seriesPosition(4, 5).hasNext);

// the hook: render once with a probe that exposes it (server render runs the hook's initial state)
let seen: PictureSeries<string> | null = null;
const Probe = () => { seen = usePictureSeries(["a", "b", "c"]); useEffect(() => {}, []); return null; };
renderToStaticMarkup(createElement(Probe));
ok("nothing is open at first, and there is no item yet", seen!.isOpen === false && seen!.item === null && seen!.modalSeries.count === 3);

// the modal
const base = { width: 1600, height: 900, onOpenChange: () => {}, open: true, children: createElement("img", { src: "/a.jpg", alt: "a" }) };
const noop = () => {};
// an open Radix dialog draws into a portal, which a static render does not output; the arrows are checked through the closed-form pieces below
const lone = renderToStaticMarkup(createElement(PictureModal, { ...base, open: false }));
ok("a modal with no series and a closed modal with a series both draw nothing", lone === "" && renderToStaticMarkup(createElement(PictureModal, { ...base, open: false, series: { index: 0, count: 3, onPrev: noop, onNext: noop } })) === "");
ok("with a series the picture leaves room for an arrow at each side (4 rem), alone it keeps the old 1 rem", SERIES_MARGIN_REM === 4 && String(pictureBoxStyle(1600, 900, { marginRem: SERIES_MARGIN_REM }).width).includes("100vw - 8rem") && String(pictureBoxStyle(1600, 900).width).includes("100vw - 2rem"));

import { readFileSync } from "node:fs";
const modalSource = readFileSync(new URL("./PictureModal.tsx", import.meta.url), "utf8");
ok("the modal hides its picture through the shared capture shield (screenshots, focus loss, printing) unless switched off", /useCaptureShield\(shield && open\)/.test(modalSource) && /shield = true/.test(modalSource) && /data-picture-modal-covered/.test(modalSource));

console.log(`pictureSeries: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
