// src/SlideSwitch.selftest.tsx
// Run: npx tsx src/SlideSwitch.selftest.tsx
// The sliding switch: where the thumb sits for any number of choices, the colour setting, a disabled choice, a wrapped choice, and the text a screen reader gets.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SlideSwitch, { thumbPlace } from "./SlideSwitch";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const opts = [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }];
const draw = (p: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(SlideSwitch as never, { options: opts, value: "a", onChange: () => {}, ariaLabel: "Pick one", ...p }));

ok("two choices: the thumb is half the inner width, first at rest, second one whole thumb to the right", thumbPlace(2, 0)?.shift === "translateX(0%)" && thumbPlace(2, 1)?.shift === "translateX(100%)" && thumbPlace(2, 1)?.width === "calc((100% - 0.5rem) / 2)");
ok("three choices: a third of the width, the last one two thumbs along", thumbPlace(3, 2)?.shift === "translateX(200%)" && thumbPlace(3, 2)?.width === "calc((100% - 0.5rem) / 3)");
ok("a value that matches no choice, or no choices, has no thumb", thumbPlace(2, -1) === null && thumbPlace(2, 2) === null && thumbPlace(0, 0) === null);
ok("the thumb moves with a transition (it slides) and stands still under reduced motion", draw().includes("transition-transform") && draw().includes("motion-reduce:transition-none"));
ok("the chosen choice is pressed and the other is not", (() => { const h = draw({ value: "b" }); return h.indexOf('aria-pressed="false"') < h.indexOf('aria-pressed="true"'); })());
ok("the group is named for a screen reader", draw().includes('role="group"') && draw().includes('aria-label="Pick one"'));
ok("the default tone is the app's blue; a tone setting changes the thumb and the edge", draw().includes("from-primary-500") && draw({ tone: "amber" }).includes("from-amber-400") && draw({ tone: "amber" }).includes("border-amber-500/45") && !draw({ tone: "amber" }).includes("from-primary-500"));
ok("every tone draws something of its own", ["primary", "amber", "violet", "emerald", "rose"].every((t) => draw({ tone: t }).includes("bg-gradient-to-br")));
ok("a disabled choice is disabled", renderToStaticMarkup(createElement(SlideSwitch as never, { options: [opts[0], { ...opts[1], disabled: true }], value: "a", onChange: () => {}, ariaLabel: "x" })).includes("disabled"));
ok("a wrap puts the button inside what it returns", draw({ options: [opts[0], { ...opts[1], wrap: (b: unknown) => createElement("div", { "data-tip": "1" }, b as never) }] }).includes('<div data-tip="1"><button'));
ok("the icon and the label are both drawn", draw({ options: [{ value: "a", label: "Alpha", icon: createElement("i", { id: "ic" }) }, opts[1]] }).includes('<i id="ic"></i>Alpha'));
ok("the columns follow the number of choices", draw({ options: [...opts, { value: "c", label: "Gamma" }] }).includes("repeat(3, minmax(0, 1fr))"));
console.log(`SlideSwitch: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
