// src/glassThemeSwitch.selftest.ts
// Run: npx tsx src/glassThemeSwitch.selftest.ts
// The glass light/dark switch (GlassSwitchButton.tsx + glassThemeSwitch.css + glassRefraction.ts) and the rule that picks it (themeSwitchOfTheDay.ts, used by ThemeToggle.tsx): odd date in India = glass, even date = pixel, the same answer
// in every time zone; the bending map is neutral in the middle and pulls harder towards the rim, the same on all four sides; the css keeps its own transitions while the page fades, sizes everything from one unit, uses no fixed px.
import { readFileSync } from "node:fs";
import { switchDayInIndia, switchKindOn } from "./themeSwitchOfTheDay";
import { REFRACTION_H, REFRACTION_W, refractionMap } from "./glassRefraction";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log("FAIL", name); } };
const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const css = read("./glassThemeSwitch.css");
const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
const tsx = read("./GlassSwitchButton.tsx");
const toggle = read("./ThemeToggle.tsx");
const pkg = JSON.parse(read("../package.json"));

// ---- the rule of the day (the date in India, IST = UTC+5:30) ----
ok("27 Dec 2026 noon in India is an odd date: glass", switchKindOn(Date.UTC(2026, 11, 27, 6, 30)) === "glass");
ok("28 Dec 2026 noon in India is an even date: pixel", switchKindOn(Date.UTC(2026, 11, 28, 6, 30)) === "pixel");
ok("the date turns at midnight IN INDIA (18:30 UTC), not at midnight UTC", switchKindOn(Date.UTC(2026, 11, 27, 18, 29, 59)) === "glass" && switchKindOn(Date.UTC(2026, 11, 27, 18, 30, 0)) === "pixel");
ok("early morning in India still belongs to the date in India, not to the day before in UTC", switchDayInIndia(Date.UTC(2026, 11, 27, 20, 0)) === 28);
ok("a Date and milliseconds give the same answer", switchKindOn(new Date(Date.UTC(2026, 0, 1, 12))) === switchKindOn(Date.UTC(2026, 0, 1, 12)));
{
  let odd = 0, even = 0;
  for (let d = 1; d <= 31; d++) {
    const k = switchKindOn(Date.UTC(2026, 11, d, 6, 30)); // 12:00 in India
    ok(`day ${d}: ${d % 2 ? "glass" : "pixel"}`, k === (d % 2 ? "glass" : "pixel"));
    if (k === "glass") odd++; else even++;
  }
  ok("odd days of a 31-day month: 16 glass, 15 pixel", odd === 16 && even === 15);
}
ok("ThemeToggle shows the glass switch on odd and the pixel switch on even dates", toggle.includes("switchKindOn") && toggle.includes("<GlassSwitchButton") && toggle.includes("<PixelSwitchButton"));

// ---- the bending map ----
{
  const m = refractionMap();
  const at = (i: number, j: number) => { const k = (j * REFRACTION_W + i) * 4; return [m[k], m[k + 1], m[k + 2], m[k + 3]]; };
  ok("the map has one pixel per spot", m.length === REFRACTION_W * REFRACTION_H * 4);
  const mid = at(REFRACTION_W / 2, REFRACTION_H / 2);
  ok("in the middle of the lens nothing moves (128, 128)", Math.abs(mid[0] - 128) <= 1 && Math.abs(mid[1] - 128) <= 1 && mid[2] === 128 && mid[3] === 255);
  const near = (v: number[]) => Math.hypot(v[0] - 128, v[1] - 128);
  ok("the pull is stronger at the rim than half way out", near(at(REFRACTION_W - 2, REFRACTION_H / 2)) > near(at(REFRACTION_W * 0.75, REFRACTION_H / 2)));
  const right = at(REFRACTION_W - 1, REFRACTION_H / 2), left = at(0, REFRACTION_H / 2), top = at(REFRACTION_W / 2, 0), bottom = at(REFRACTION_W / 2, REFRACTION_H - 1);
  ok("it pulls inwards on every side (right side left, left side right, top down, bottom up)", right[0] < 128 && left[0] > 128 && top[1] > 128 && bottom[1] < 128);
  ok("it is the same strength on all four sides", Math.abs(near(right) - near(left)) <= 2 && Math.abs(near(top) - near(bottom)) <= 2);
  ok("the same map every time", JSON.stringify(Array.from(refractionMap().slice(0, 500))) === JSON.stringify(Array.from(m.slice(0, 500))));
}

// ---- the css ----
ok("the page's colour-only fade does not replace the switch's own transitions", /html\.theme-fade \.lgsw,\s*html\.theme-fade \.lgsw \*\s*\{\s*transition:\s*var\(--lgsw-tr\)\s*!important/.test(code));
ok("the switch does not lift on hover (it distorted the glass)", !/\.lgsw:hover/.test(css) && !/\.pxsw:hover/.test(read("./pixelThemeSwitch.css")));
ok("the look follows the page's data-theme", code.includes("[data-theme='light'] .lgsw-lens") && code.includes("[data-theme='light'] .lgsw-track"));
ok("every size comes from one unit", /--lgsw-u:\s*2\.8rem/.test(code) && /\.lgsw-sm\s*\{\s*--lgsw-u:/.test(code));
ok("no fixed px size (a 1px hairline is fine)", !/(?<![\w.-])(?!1px)\d+(\.\d+)?px/.test(code));
ok("no rem size outside the unit", !/(?<!--lgsw-u:\s)(?<!\d)\d*\.?\d+rem/.test(code.replace(/--lgsw-u:\s*[\d.]+rem/g, "")));
ok("it needs no app token but the focus colour, which has a fallback", !/var\(--(?!lgsw)(?!color-primary-500, )/.test(code));
ok("a person who wants less motion gets none of the squash", /prefers-reduced-motion[\s\S]*animation:\s*none/.test(code));
ok("the lens slide has its layer ready before a press", /\.lgsw-lens \{[^}]*will-change:\s*transform/.test(css));
ok("the two squash animations are one and the same", (() => { const f = (n: string) => css.match(new RegExp(`@keyframes lgsw-squash-${n} \\{([\\s\\S]*?)\\n\\}`))?.[1]; return !!f("a") && f("a") === f("b"); })());
ok("the squash plays on a smooth curve: linear timing, many steps, speed never jumps and never stops half way (my request, 2026-12-29)", (() => {
  const body = css.match(/@keyframes lgsw-squash-a \{([\s\S]*?)\n\}/)?.[1] ?? "";
  const steps = [...body.matchAll(/([\d.]+)%\s*\{\s*scale:\s*([\d.]+)\s+([\d.]+)/g)].map((m) => ({ t: +m[1] / 100, x: +m[2], y: +m[3] }));
  if (steps.length < 30 || !/lgsw-squash-a 0\.42s linear both/.test(css)) return false;
  // the speed of the width between steps: it may change a little from step to step, but not jump (a jerk), and it may be (near) zero only at the turning points
  const v = steps.slice(1).map((s, i) => (s.x - steps[i].x) / (s.t - steps[i].t));
  const jump = Math.max(...v.slice(1).map((x, i) => Math.abs(x - v[i])));
  const narrowest = Math.min(...steps.map((s) => s.x)), widest = Math.max(...steps.slice(10).map((s) => s.x));
  return jump < 2 && Math.abs(narrowest - 0.64) < 0.005 && Math.abs(widest - 1.06) < 0.01 && steps[0].x === 1 && steps[steps.length - 1].x === 1;
})());

// ---- the component ----
ok("the button is a switch and says on or off", tsx.includes('role="switch"') && tsx.includes("aria-checked"));
ok("it uses the shared press logic and can persist", tsx.includes("useThemeFlip") && tsx.includes("persistTo"));
ok("the squash starts only when the theme CHANGES (never when the page opens)", tsx.includes("changes === 0"));
ok("the bending is switched on only in Chromium", tsx.includes('"Chromium"') && tsx.includes("lgsw-bends"));
ok("the glass css is pulled in by the pixel css, so the apps need no new import", /@import\s+"\.\/glassThemeSwitch\.css"/.test(read("./pixelThemeSwitch.css")));
ok("the apps can import the css and the pieces", pkg.exports["./glassThemeSwitch.css"] === "./src/glassThemeSwitch.css" && ["./GlassSwitchButton", "./PixelSwitchButton", "./themeFlip", "./themeSwitchOfTheDay", "./glassRefraction"].every((k) => !!pkg.exports[k]));
console.log(fail ? `glassThemeSwitch: ${fail} FAILED` : `glassThemeSwitch: all ${pass} checks passed`);
process.exit(fail ? 1 : 0);
