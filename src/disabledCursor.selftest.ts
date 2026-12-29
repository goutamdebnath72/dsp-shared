// src/disabledCursor.selftest.ts
// Run: npx tsx src/disabledCursor.selftest.ts
// The one "not allowed" cursor of every inactive control (disabledCursor.css), imported by all three apps, and no control hiding it
// with its own cursor:default or pointer-events:none (my request, 2026-12-29).
import { readFileSync, readdirSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log("FAIL", name); } };
const here = new URL("./", import.meta.url);
const css = readFileSync(new URL("./disabledCursor.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

ok("a disabled button, field and anything aria-disabled or data-disabled shows not-allowed", /:disabled,\s*\[aria-disabled="true"\],\s*\[data-disabled\]/.test(css) && /cursor:\s*not-allowed/.test(css));
ok("the icon or text inside a switched-off control shows it too", /:is\(button[^)]*\):is\(:disabled[^)]*\) \*/.test(css));
ok("the rule is plain (not in a layer), so it beats cursor-pointer utilities", !/@layer/.test(css));

// The three apps import it (IMS app/, ESS and the intranet src/app/).
const apps = ["../../ims-revamp/app/globals.css", "../../dsp-ess/src/app/globals.css", "../../dsp-intranet/src/app/globals.css"];
for (const a of apps) {
  try { ok(`${a.split("/")[2]} imports the shared cursor rule`, /dsp-shared\/src\/disabledCursor\.css/.test(readFileSync(new URL(a, here), "utf8"))); } catch { /* the sibling app is not checked out here */ }
}

// No shared file may switch the cursor off for a disabled control.
const bad: string[] = [];
for (const f of readdirSync(here).filter((n) => /\.(tsx|ts|css)$/.test(n) && !/selftest/.test(n) && n !== "disabledCursor.css")) {
  const s = readFileSync(new URL(f, here), "utf8");
  if (/disabled:cursor-(default|auto|pointer)|:disabled\s*\{[^}]*cursor:\s*(default|auto|pointer)|\[disabled\]\s*\{[^}]*cursor:\s*(default|auto|pointer)|data-\[disabled\]:pointer-events-none/.test(s)) bad.push(f);
  if (/\[data-off\]\s*\{[^}]*pointer-events:\s*none/.test(s)) bad.push(f + " (data-off)");
}
ok(`no shared file hides the not-allowed cursor (${bad.join(", ") || "none"})`, bad.length === 0);

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
ok("the test is part of npm test", /disabledCursor\.selftest/.test(pkg.scripts.test));
console.log(`disabledCursor selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
