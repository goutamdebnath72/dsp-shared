// src/waitingMotion.selftest.tsx
// Run: npx tsx src/waitingMotion.selftest.tsx
// The one turning arc (Spinner.tsx) and the one sliding bar (BusyBar.tsx), plain CSS, the same in the three apps (my request, 2026-12-30), and nobody drawing their own any more.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { Spinner } from "./Spinner";
import { BusyBar, BusyBarFill } from "./BusyBar";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log("FAIL", name); } };
const here = fileURLToPath(new URL("./", import.meta.url));

const css = readFileSync(join(here, "waitingMotion.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
ok("the arc turns once a second, linearly, for ever, by a transform only", /\.dsp-spinner\s*\{\s*animation:\s*dsp-spin 1s linear infinite/.test(css) && /@keyframes dsp-spin\s*\{\s*to\s*\{\s*transform:\s*rotate\(360deg\)/.test(css));
ok("the bar slides from -100% to 300% in 1.1 s, eased, for ever, by a transform only (as the three ESS bars did)", /@keyframes dsp-busy-slide\s*\{\s*from\s*\{\s*transform:\s*translateX\(-100%\)[^}]*\}\s*to\s*\{\s*transform:\s*translateX\(300%\)/.test(css) && /\.dsp-busybar-fill\s*\{\s*animation:\s*dsp-busy-slide 1.1s ease-in-out infinite/.test(css));
ok("for reduced motion both keep moving, three times slower (a frozen arc looks like a hung page)", /prefers-reduced-motion: reduce\)\s*\{[^}]*\.dsp-spinner\s*\{\s*animation-duration:\s*3s[^}]*\}[^}]*\.dsp-busybar-fill\s*\{\s*animation-duration:\s*3\.3s/.test(css));
ok("nothing in it animates a size or a position (only transform), and it has no px", !/animation[^;]*(width|height|left|top)/.test(css) && !/\d\s*px\b/.test(css));

const a = renderToStaticMarkup(<Spinner className="size-4 text-primary-500" />);
ok("the arc is the old three-quarter circle with round ends, hidden from screen readers, its own size class winning over the default 1.5 rem", /class="dsp-spinner size-4 text-primary-500"/.test(a) && /d="M21 12a9 9 0 1 1-6\.219-8\.56"/.test(a) && /stroke-linecap="round"/.test(a) && /aria-hidden="true"/.test(a));
ok("without a size it is 1.5 rem; with a label it is announced", /class="dsp-spinner size-6"/.test(renderToStaticMarkup(<Spinner />)) && /role="status" aria-label="Saving"/.test(renderToStaticMarkup(<Spinner label="Saving" />)));
const bar = renderToStaticMarkup(<BusyBar trackClassName="bg-primary-500/15" fillClassName="from-primary-400 to-violet-400" />);
ok("the bar is a thin track along the top edge with a third-width fill that slides", /h-1 overflow-hidden bg-primary-500\/15/.test(bar) && /dsp-busybar-fill block h-full w-1\/3 rounded-full bg-gradient-to-r from-primary-400 to-violet-400/.test(bar) && /class="dsp-busybar-fill/.test(renderToStaticMarkup(<BusyBarFill />)));

const pkg = JSON.parse(readFileSync(join(here, "../package.json"), "utf8"));
ok("exported, and part of npm test", !!pkg.exports["./waitingMotion.css"] && !!pkg.exports["./Spinner"] && !!pkg.exports["./BusyBar"] && /waitingMotion\.selftest/.test(pkg.scripts.test));

// The three apps: they import the css, and no one draws a spinner or a bar of their own.
const walk = (d: string): string[] => { try { return readdirSync(d).flatMap((n) => { if (n === "node_modules" || n === ".next") return []; const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) && !/selftest|\.test\./.test(n) ? [p] : []; }); } catch { return []; } };
const apps: Array<[string, string[]]> = [["ims-revamp", ["components", "app"]], ["dsp-ess", ["src"]], ["dsp-intranet", ["src"]], ["dsp-shared", ["src"]]];
for (const [app, dirs] of apps) {
  const root = join(here, app === "dsp-shared" ? ".." : join("../..", app));
  const files = dirs.flatMap((d) => walk(join(root, d)));
  if (!files.length) continue; // the sibling app is not checked out here
  const lines = (f: string) => readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l));
  const icon = files.filter((f) => lines(f).some((l) => /<Loader2|<LoaderCircle|\bLoader2,|\{ Loader2\b/.test(l)) && !f.endsWith("GlassyOtp.tsx"));
  ok(`${app}: no spinner icon of an icon library is used for waiting (use Spinner): ${icon.map((f) => f.split(app + "/")[1]).join(", ") || "none"}`, icon.length === 0);
  const own = files.filter((f) => lines(f).some((l) => /animate-spin/.test(l) && !/RefreshCw|\/\//.test(l)));
  ok(`${app}: no own animate-spin except a refresh icon turning while it refreshes: ${own.map((f) => f.split(app + "/")[1]).join(", ") || "none"}`, own.length === 0);
  const js = files.filter((f) => lines(f).some((l) => /repeat:\s*Infinity/.test(l) && /"-100%",\s*"300%"/.test(l)));
  ok(`${app}: no sliding bar counted in JavaScript (use BusyBar): ${js.map((f) => f.split(app + "/")[1]).join(", ") || "none"}`, js.length === 0);
  if (app !== "dsp-shared") {
    const g = app === "ims-revamp" ? "app/globals.css" : "src/app/globals.css";
    ok(`${app} imports waitingMotion.css`, /dsp-shared\/src\/waitingMotion\.css/.test(readFileSync(join(root, g), "utf8")));
  }
}
console.log(`waitingMotion selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
