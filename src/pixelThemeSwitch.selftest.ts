// src/pixelThemeSwitch.selftest.ts
// Run: npx tsx src/pixelThemeSwitch.selftest.ts
// The light/dark switch (ThemeToggle.tsx + pixelThemeSwitch.css + pixelThemeSwitch.ts): the pictures are inside their square, repeatable, free of doubles; the css keeps its own transitions while the page fades, sizes everything from one unit, uses no
// fixed px, and the apps can import it.
import { readFileSync } from "node:fs";
import { MOON, PIXEL_GRID, SUN, scatterOf } from "./pixelThemeSwitch";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log("FAIL", name); } };
const css = readFileSync(new URL("./pixelThemeSwitch.css", import.meta.url), "utf8");
const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
const tsx = readFileSync(new URL("./ThemeToggle.tsx", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

for (const [name, list] of [["moon", MOON], ["sun", SUN]] as const) {
  ok(`${name}: has pixels`, list.length > 20);
  ok(`${name}: every pixel is inside the square`, list.every((p) => p.x >= 0 && p.y >= 0 && p.x < PIXEL_GRID && p.y < PIXEL_GRID && Number.isInteger(p.x) && Number.isInteger(p.y)));
  ok(`${name}: no two pixels on one spot`, new Set(list.map((p) => `${p.x},${p.y}`)).size === list.length);
}
ok("the moon has a bright crescent, a dim rest and a sparkle", ["lit", "dim", "spark"].every((t) => MOON.some((p) => p.tone === t)));
ok("the sun has a core and rays", ["core", "ray"].every((t) => SUN.some((p) => p.tone === t)));
ok("loose spots are repeatable (server and browser agree)", JSON.stringify(scatterOf(7, 3)) === JSON.stringify(scatterOf(7, 3)));
ok("loose spots differ from pixel to pixel", scatterOf(1, 3).dx !== scatterOf(2, 3).dx);
ok("a pixel waits at most a quarter second", Array.from({ length: 200 }, (_, i) => scatterOf(i, 3).delay).every((d) => d >= 0 && d <= 0.22));
ok("loose pixels fly out of the picture", Array.from({ length: 200 }, (_, i) => scatterOf(i, 3)).every((s) => Math.hypot(s.dx, s.dy) >= 3.9));

ok("the page's colour-only fade does not replace the switch's own transitions", /html\.theme-fade \.pxsw,\s*html\.theme-fade \.pxsw \*\s*\{\s*transition:\s*var\(--pxsw-tr\)\s*!important/.test(code));
ok("the look follows the page's data-theme", code.includes("[data-theme='light'] .pxsw"));
ok("every size comes from one unit", /--pxsw-u:\s*1rem/.test(code) && /\.pxsw-sm\s*\{\s*--pxsw-u:/.test(code));
ok("no fixed px size (a 1px hairline is fine)", !/(?<![\w.-])(?!1px)\d+(\.\d+)?px/.test(code));
ok("no rem size outside the unit", !/(?<!--pxsw-u:\s)(?<!\d)\d*\.?\d+rem/.test(code.replace(/--pxsw-u:\s*[\d.]+rem/g, "")));
ok("it needs no app token but the focus colour, which has a fallback", !/var\(--(?!pxsw)(?!color-primary-500, )/.test(code));
ok("the button is a switch and says on or off", tsx.includes('role="switch"') && tsx.includes("aria-checked"));
ok("it writes the same cookie as before and can persist", tsx.includes("THEME_COOKIE") && tsx.includes("persistTo"));
ok("the apps can import the css", pkg.exports["./pixelThemeSwitch.css"] === "./src/pixelThemeSwitch.css");
console.log(fail ? `pixelThemeSwitch: ${fail} FAILED` : `pixelThemeSwitch: all ${pass} checks passed`);
process.exit(fail ? 1 : 0);
