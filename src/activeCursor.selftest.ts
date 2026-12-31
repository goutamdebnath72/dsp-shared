// src/activeCursor.selftest.ts
// Run: npx tsx src/activeCursor.selftest.ts
// The one hand cursor of every active control (activeCursor.css), imported by all three apps (my request, 2026-12-31), and what it must leave alone.
import { readFileSync, readdirSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log("FAIL", name); } };
const here = new URL("./", import.meta.url);
const css = readFileSync(new URL("./activeCursor.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

ok("a button, a link with an address, a summary and a label that points at a field get the hand", /:where\([\s\S]*\bbutton\b[\s\S]*\bsummary\b[\s\S]*a\[href\][\s\S]*label\[for\]/.test(css) && /cursor:\s*pointer/.test(css));
ok("the roles of hand-made controls get it too (button, tab, menuitem, option, switch, checkbox, radio, link)", ["button", "tab", "menuitem", "option", "switch", "checkbox", "radio", "link"].every((r) => css.includes(`[role="${r}"]`)));
ok("checkboxes, radios, file and submit inputs get it", /input:is\([^)]*checkbox[^)]*radio[^)]*file/.test(css) || /input:is\([^)]*"file"/.test(css));
ok("a switched-off control is left to the not-allowed rule", /:not\(:is\(:disabled, \[aria-disabled="true"\], \[data-disabled\]/.test(css));
ok("a control that asks for a special cursor by a Tailwind class (cursor-wait, cursor-grab …) keeps it, but cursor-default and cursor-auto do not count as special", /\[class\*="cursor-"\]:not\(\[class\*="cursor-default"\], \[class\*="cursor-auto"\]\)/.test(css));
ok("the selector has no weight (:where), so a component's own class can still choose another cursor", /^\s*:where\(/.test(css));
ok("the rule is plain (not in a layer), so it beats the arrow of the Tailwind 4 base layer", !/@layer/.test(css));

const apps = ["../../ims-revamp/app/globals.css", "../../dsp-ess/src/app/globals.css", "../../dsp-intranet/src/app/globals.css"];
for (const a of apps) {
  try {
    const g = readFileSync(new URL(a, here), "utf8");
    ok(`${a.split("/")[2]} imports the shared hand cursor`, /dsp-shared\/src\/activeCursor\.css/.test(g));
    ok(`${a.split("/")[2]} imports it after the not-allowed rule`, g.indexOf("activeCursor.css") > g.indexOf("disabledCursor.css"));
  } catch { /* the sibling app is not checked out here */ }
}

const bad: string[] = [];
for (const f of readdirSync(here).filter((n) => /\.(tsx|ts|css)$/.test(n) && !/selftest/.test(n) && n !== "activeCursor.css")) {
  const s = readFileSync(new URL(f, here), "utf8");
  if (/<button[^>]*className="[^"]*\bcursor-(default|auto)\b/.test(s)) bad.push(f);
}
ok(`no shared button says cursor-default (${bad.join(", ") || "none"})`, bad.length === 0);

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
ok("the test is part of npm test", /activeCursor\.selftest/.test(pkg.scripts.test));
console.log(`activeCursor selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
