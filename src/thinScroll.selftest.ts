// src/thinScroll.selftest.ts
// Run: npx tsx src/thinScroll.selftest.ts
// The shared scrollbar rule (thinScroll.css): thin, hover-only, not on the page itself, exported for the apps, and no fixed px.
import { readFileSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log("FAIL", name); } };
const css = readFileSync(new URL("./thinScroll.css", import.meta.url), "utf8");
const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

ok("every box but the page is thin and invisible at rest", /:where\(:not\(html, body\)\)\s*\{\s*scrollbar-width:\s*thin;\s*scrollbar-color:\s*transparent transparent/.test(code));
ok("the thumb shows only on hover", /:where\(:not\(html, body\)\):hover\s*\{\s*scrollbar-color:\s*color-mix/.test(code));
ok("it is in the base layer, so a class can override it", /@layer base\s*\{/.test(code));
ok("thin-scroll is a Tailwind utility (variants like @4xl: work)", /@utility thin-scroll\s*\{/.test(code));
ok("older browsers get the webkit fallback", code.includes("@supports not (scrollbar-width: thin)") && code.includes("::-webkit-scrollbar-thumb"));
ok("the colour needs no app token", !/var\(--/.test(code));
ok("no fixed px size", !/\d+px/.test(code));
ok("the apps can import it", pkg.exports["./thinScroll.css"] === "./src/thinScroll.css");
console.log(fail ? `thinScroll: ${fail} FAILED` : `thinScroll: all ${pass} checks passed`);
process.exit(fail ? 1 : 0);
