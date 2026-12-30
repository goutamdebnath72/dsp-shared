// src/tapArea.selftest.ts
// Run: npx tsx src/tapArea.selftest.ts
// The invisible finger-sized hit area for small buttons (tapArea.css), the same in the three apps (my request, 2026-12-30).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const here = fileURLToPath(new URL("./", import.meta.url));

// 1. the rule itself
const raw = readFileSync(join(here, "tapArea.css"), "utf8");
const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");
ok("only for a finger (pointer: coarse), so a mouse never gets overlapping areas", /@media\s*\(pointer:\s*coarse\)/.test(css));
ok("in the components layer, so a Tailwind absolute/fixed/sticky on the button still wins", /@layer\s+components/.test(css));
ok("the area is an invisible ::after, centred", /\.dsp-tap::after\s*\{[^}]*content:\s*""[^}]*position:\s*absolute[^}]*left:\s*50%[^}]*top:\s*50%/.test(css));
ok("at least 3rem each way, never smaller than the button", /width:\s*max\(100%,\s*3rem\)/.test(css) && /height:\s*max\(100%,\s*3rem\)/.test(css));
ok("rem and percent only, no px", !/\d\s*px\b/.test(css));
const pkg = JSON.parse(readFileSync(join(here, "../package.json"), "utf8"));
ok("tapArea.css is exported", !!pkg.exports["./tapArea.css"]);
ok("the test is part of npm test", /tapArea\.selftest/.test(pkg.scripts.test));
ok("the shared Button's small size carries it", /sm:\s*"[^"]*\bdsp-tap\b/.test(readFileSync(join(here, "Button.tsx"), "utf8")));

// 2. every small button in the three apps carries it
const walk = (d: string): string[] => { try { return readdirSync(d).flatMap((n) => { if (n === "node_modules" || n === ".next") return []; const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.tsx$/.test(n) && !/selftest|\.test\./.test(n) ? [p] : []; }); } catch { return []; } };
// a height or size class below 2.75rem (Tailwind step N is N/4 rem)
const isSmall = (cls: string) => [...cls.matchAll(/(?<![\w:-])(?:size|h)-(\d+(?:\.\d+)?|\[([0-9.]+)rem\])(?![\w.])/g)].some((m) => (m[2] ? parseFloat(m[2]) : parseFloat(m[1]) / 4) < 2.75);
const smallButtons = (src: string): string[] => {
  const found: string[] = [];
  for (const m of src.matchAll(/<(button|Button|motion\.button)\b/g)) {
    let j = m.index! + m[0].length, depth = 0;
    for (; j < src.length; j++) { const c = src[j]; if (c === "{") depth++; else if (c === "}") depth--; else if (c === ">" && depth === 0 && src[j - 1] !== "=") break; }
    const tag = src.slice(m.index!, j + 1);
    const cm = tag.match(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{"([^"]*)"\})/);
    const cls = cm ? (cm[1] ?? cm[2] ?? cm[3] ?? "") : "";
    if (isSmall(cls) && !/\bdsp-tap\b/.test(cls) && !/\bw-full\b/.test(cls)) found.push(`line ${src.slice(0, m.index!).split("\n").length}`);
  }
  return found;
};
// the login card is locked (login.lock.selftest.ts), so its small button is left as it is
const LEFT_ALONE = ["NeuLoginCard.tsx"];
ok("the finder sees a small button", smallButtons(`<button className="grid size-8">x</button>`).length === 1);
ok("the finder lets a marked one through", smallButtons(`<button className="dsp-tap grid size-8">x</button>`).length === 0);
ok("the finder lets a 2.75rem one through", smallButtons(`<button className="grid size-11">x</button>`).length === 0);
const apps: Array<[string, string[]]> = [["ims-revamp", ["components", "app"]], ["dsp-ess", ["src"]], ["dsp-intranet", ["src"]], ["dsp-shared", ["src"]]];
for (const [app, dirs] of apps) {
  const root = join(here, app === "dsp-shared" ? ".." : join("../..", app));
  const files = dirs.flatMap((d) => walk(join(root, d))).filter((f) => !LEFT_ALONE.some((n) => f.endsWith(n)));
  if (!files.length) continue; // the sibling app is not checked out here
  const bad = files.flatMap((f) => smallButtons(readFileSync(f, "utf8")).map((l) => `${f.split(app + "/")[1]} ${l}`));
  ok(`${app}: every button under 2.75rem carries dsp-tap: ${bad.join(", ") || "none"}`, bad.length === 0);
  if (app !== "dsp-shared") {
    const g = app === "ims-revamp" ? "app/globals.css" : "src/app/globals.css";
    ok(`${app} imports tapArea.css`, /dsp-shared\/src\/tapArea\.css/.test(readFileSync(join(root, g), "utf8")));
  }
}
console.log(`tapArea selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
