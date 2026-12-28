// src/neonButton.selftest.tsx
// Run: npx tsx src/neonButton.selftest.tsx
// The neon hover button (my video "neon on hover.mp4"): the numbers I measured, rem-only sizes, one style for every button, the Button variant.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "./Button";
import { NeonStyle } from "./NeonStyle";
import { NEON_CLASS, NEON_CSS } from "./neonCss";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const draw = (p: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(Button as never, { variant: "neon", ...p }, "Neon"));

ok("the colour of the video is the default: a #00ffcc border, black filling and black letters on hover", /--dsn-color:#00ffcc/.test(NEON_CSS) && /--dsn-base:#000/.test(NEON_CSS) && /--dsn-ink:#000/.test(NEON_CSS) && /border:\.125rem solid var\(--dsn-color\)/.test(NEON_CSS) && /background:var\(--dsn-base\)/.test(NEON_CSS));
ok("the transition is the measured 'all 0.2s ease', for going in and for going back", (NEON_CSS.match(/transition:all \.2s ease/g) ?? []).length === 1 && !/\.dsn:hover[^{]*\{[^}]*transition/.test(NEON_CSS));
ok("the hover fills with the colour and spreads three glows (5, 15 and 40 as measured)", /\.dsn:hover[^{]*\{[^}]*background:var\(--dsn-color\)/.test(NEON_CSS) && /box-shadow:0 0 \.3125rem var\(--dsn-color\),0 0 \.9375rem var\(--dsn-color\),0 0 2\.5rem var\(--dsn-color\)/.test(NEON_CSS));
ok("the letters turn black with !important, so a page rule for hovered buttons cannot colour them", /color:var\(--dsn-ink\)!important/.test(NEON_CSS));
ok("capital letters, medium weight, 6px corners and 28px side space as rem", /text-transform:uppercase/.test(NEON_CSS) && /font-weight:500/.test(NEON_CSS) && /border-radius:\.375rem/.test(NEON_CSS) && /padding-inline:1\.75rem/.test(NEON_CSS) && /font-size:\.8125rem/.test(NEON_CSS));
ok("no px size at all (the one-scale rule)", !/\d+px/.test(NEON_CSS));
ok("a disabled or refused button gets no glow", /:hover:not\(:disabled\):not\(\[aria-disabled='true'\]\)/.test(NEON_CSS));
ok("the style is outside any layer (so it beats the size utilities of the button)", !/@layer/.test(NEON_CSS));
ok("Button variant neon carries the class and brings the style once", draw().includes(`class="`) && new RegExp(`\\b${NEON_CLASS}\\b`).test(draw()) && draw().includes("--dsn-color") && !draw({ variant: "primary" }).includes("--dsn-color"));
ok("NeonStyle alone draws the same style for a link", renderToStaticMarkup(createElement(NeonStyle)).includes(".dsn:hover"));
ok("a reduced-motion setting shortens the transition", /prefers-reduced-motion:reduce\)\{\[data-theme='dark'\] \.dsn\{transition-duration:\.01s\}/.test(NEON_CSS));
ok("the neon is ONLY for a dark page: every rule is scoped to the dark theme (no .dsn rule stands alone)", NEON_CSS.split("\n").filter((l) => /\.dsn/.test(l)).every((l) => /^(\[data-theme='dark'\] \.dsn|@media[^{]*\{\[data-theme='dark'\] \.dsn)/.test(l)));
ok("Button variant neon keeps the primary look for a light page", draw().includes("from-primary-500") && draw().includes("text-white") && new RegExp(`\\b${NEON_CLASS}\\b`).test(draw()));
console.log(`neon button: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
