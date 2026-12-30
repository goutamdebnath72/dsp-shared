// src/scrim.selftest.ts
// Run: npx tsx src/scrim.selftest.ts
// The one dark layer behind every window (scrim.css) and the one lock on the page's scrolling (scrollLock.ts, usePageScrollLock.ts), the same in the three apps (my request, 2026-12-30).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lockHolders, lockPageScroll, type LockEnv } from "./scrollLock";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const here = fileURLToPath(new URL("./", import.meta.url));

// 1. the layer itself
const css = readFileSync(join(here, "scrim.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
ok("one colour, one variable: black at 80 %", /--dsp-scrim:\s*rgb\(0 0 0 \/ 0\.8\)/.test(css));
ok("the layer uses it and keeps a wheel turn from reaching the page", /\.dsp-scrim\s*\{[^}]*background-color:\s*var\(--dsp-scrim\)[^}]*overscroll-behavior:\s*contain/.test(css));
ok("the rule is plain (not in a layer), so it wins over a stray Tailwind colour", !/@layer/.test(css));
ok("the shared dialog and the shared picture window use it", /dsp-scrim/.test(readFileSync(join(here, "Dialog.tsx"), "utf8")) && /dsp-scrim/.test(readFileSync(join(here, "PictureModal.tsx"), "utf8")));
const pkg = JSON.parse(readFileSync(join(here, "../package.json"), "utf8"));
ok("scrim.css, scrollLock and usePageScrollLock are exported", !!pkg.exports["./scrim.css"] && !!pkg.exports["./scrollLock"] && !!pkg.exports["./usePageScrollLock"]);
ok("the test is part of npm test", /scrim\.selftest/.test(pkg.scripts.test));

// 2. the lock (moved here from the intranet)
const page = (): LockEnv => ({ html: { style: { overflow: "", paddingRight: "" }, clientWidth: 1145 }, innerWidth: 1160 });
const state = (e: LockEnv) => `${e.html.style.overflow}|${e.html.style.paddingRight}`;

// one window
{ const e = page(); const a = lockPageScroll(e);
  ok("the first window locks the page and pads for the scrollbar", state(e) === "hidden|15px" && a.scrollBarWidth === 15);
  a.release(); ok("and the page is as it was when it lets go", state(e) === "|" && lockHolders() === 0); }

// Two windows closed in either order (the fault was that the last one to restore put back an already locked page).
for (const order of ["first-then-second", "second-then-first"]) {
  const e = page(); const a = lockPageScroll(e);
  e.html.clientWidth = 1160; // Now the page has no scrollbar, as in the real page once it is locked
  const b = lockPageScroll(e);
  ok(`a window opened over another still knows the scrollbar width (${order})`, b.scrollBarWidth === 15 && state(e) === "hidden|15px");
  if (order === "first-then-second") { a.release(); b.release(); } else { b.release(); a.release(); }
  ok(`the page is free again whatever the order of closing (${order})`, state(e) === "|" && lockHolders() === 0, state(e));
}

// The page must still be locked while any window remains.
{ const e = page(); const a = lockPageScroll(e); const b = lockPageScroll(e); a.release();
  ok("the page stays locked while one window is still open", state(e) === "hidden|15px" && lockHolders() === 1);
  b.release(); ok("and is freed by the last", state(e) === "|"); }

// Letting go twice must not free a lock that another window still holds.
{ const e = page(); const a = lockPageScroll(e); const b = lockPageScroll(e); a.release(); a.release();
  ok("letting go twice does nothing the second time", state(e) === "hidden|15px" && lockHolders() === 1);
  b.release(); }

// A page that had its own styles must get them back.
{ const e = page(); e.html.style.overflow = "auto"; e.html.style.paddingRight = "3px"; const a = lockPageScroll(e); a.release();
  ok("the page's own styles come back as they were", state(e) === "auto|3px"); }

// A page without a scrollbar must add no padding.
{ const e = page(); e.html.clientWidth = 1160; const a = lockPageScroll(e);
  ok("no scrollbar, no padding", state(e) === "hidden|" && a.scrollBarWidth === 0); a.release(); }

// Repeated open and close cycles must leave nothing behind.
{ const e = page(); for (let i = 0; i < 50; i++) { const a = lockPageScroll(e); const b = lockPageScroll(e); (i % 2 ? a : b).release(); (i % 2 ? b : a).release(); }
  ok("fifty open-and-close rounds leave the page untouched", state(e) === "|" && lockHolders() === 0); }


// 3. the three apps: every window's layer is the shared one, every such window locks the page, and nothing else writes the page's overflow
const walk = (d: string): string[] => { try { return readdirSync(d).flatMap((n) => { if (n === "node_modules" || n === ".next") return []; const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|jsx?)$/.test(n) && !/selftest|\.test\./.test(n) ? [p] : []; }); } catch { return []; } };
const apps: Array<[string, string[]]> = [["ims-revamp", ["components", "app"]], ["dsp-ess", ["src"]], ["dsp-intranet", ["src"]], ["dsp-shared", ["src"]]];
for (const [app, dirs] of apps) {
  const root = join(here, app === "dsp-shared" ? ".." : join("../..", app));
  const files = dirs.flatMap((d) => walk(join(root, d)));
  if (!files.length) continue; // the sibling app is not checked out here
  const text = (f: string) => readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, "");
  const own = files.filter((f) => /fixed inset-0[^"'`]*bg-black\/\d+|bg-black\/\d+[^"'`]*fixed inset-0/.test(text(f)));
  ok(`${app}: no window has a dark layer of its own (use dsp-scrim): ${own.map((f) => f.split(app + "/")[1]).join(", ") || "none"}`, own.length === 0);
  const unlocked = files.filter((f) => /dsp-scrim/.test(text(f)) && !/usePageScrollLock|lockPageScroll|RadixDialog\.Overlay/.test(text(f)) && !f.endsWith("scrim.selftest.ts"));
  ok(`${app}: every window with the dark layer also locks the page: ${unlocked.map((f) => f.split(app + "/")[1]).join(", ") || "none"}`, unlocked.length === 0);
  const writers = files.filter((f) => !f.endsWith("scrollLock.ts") && /document\.(body|documentElement)\.style\.overflow\s*=|html\.style\.overflow\s*=/.test(text(f)));
  ok(`${app}: only the shared lock writes the page's overflow: ${writers.map((f) => f.split(app + "/")[1]).join(", ") || "none"}`, writers.length === 0);
  if (app !== "dsp-shared") {
    const g = app === "ims-revamp" ? "app/globals.css" : "src/app/globals.css";
    ok(`${app} imports scrim.css`, /dsp-shared\/src\/scrim\.css/.test(readFileSync(join(root, g), "utf8")));
  }
}
console.log(`scrim selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
