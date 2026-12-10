// src/sizingGuard.ts   (dsp-shared)
//
// THE GUARD BEHIND "EVERY SIZE IS REM": the rule of all three apps is that every size is written in rem (or as a share of the screen), so the whole interface scales together from the root font size (sizeScale.css) and a laptop, a
// 24-inch monitor and anything bigger look the same, in proportion. This finds the places that write a fixed px size, so each app's own sizing test can fail when one appears.
// Allowed: 1px hairlines, the lines that name a screen-width breakpoint (a screen width is not a size), and whatever an app lists as `allow` (a line that is a media query, a size measured by the program itself ...).
// Exports: filesUnder(dirs, pattern), pxOffenders(files, options). Node only (it reads files). Tested by sizingGuard.selftest.ts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** Every file under these folders whose name matches (default: stylesheets and components), selftests and unit tests left out. */
export function filesUnder(dirs: string[], pattern: RegExp = /\.(css|tsx)$/): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      if (n === "node_modules" || n === ".next") continue;
      const p = join(dir, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (pattern.test(n) && !/\.(selftest|test|sandbox)\.[a-z]+$/.test(n)) out.push(p);
    }
  };
  for (const d of dirs) walk(d);
  return out;
}

export interface PxOptions {
  /** Lines that may carry a px size (default: a line naming a --breakpoint). */
  allow?: RegExp[];
  /** px values that are fine anywhere (default: 1, the hairline). */
  okValues?: string[];
}

const PX = /(?<![\w.-])(\d+(?:\.\d+)?)px\b/g;

/** "file:line value" for every fixed px size in these files. Block comments and whole-line comments are not read: a comment may SAY "17px"; only real sizes count. */
export function pxOffenders(files: string[], { allow = [/--breakpoint/], okValues = ["1"] }: PxOptions = {}): string[] {
  const offenders: string[] = [];
  for (const f of files) {
    const source = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
    source.split("\n").forEach((line, i) => {
      if (/^\s*\/\//.test(line) || allow.some((re) => re.test(line))) return;
      for (const m of line.matchAll(PX)) if (!okValues.includes(m[1])) offenders.push(`${f}:${i + 1} ${m[0]}`);
    });
  }
  return offenders;
}
