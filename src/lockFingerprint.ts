// src/lockFingerprint.ts   (dsp-shared; ESS and IMS had two near-identical copies)
//
// The fingerprint behind the "locked page" tests (ESS: src/app/home.lock.selftest.ts and login.lock.selftest.ts; IMS: lib/login.lock.test.ts).
// Exports: fingerprintOf(tsxFiles, options). It reads every className, every style object, any named stylesheet rules and any whole stylesheets, and returns a short SHA-256 of them,
// so that any change of a size, a spacing or a class is noticed, while a changed comment or a reworded text is not.
// Read by: the lock tests only (Node only: it reads files). Paths are from the project root.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export interface FingerprintOptions {
  /** Named rules whose text is part of the fingerprint: a pattern is looked up in `cssRulesFile` (default src/app/globals.css), or give `{ file, re }` for a rule that lives in another stylesheet (dsp-shared's sizeScale.css, say). */
  cssRules?: Array<RegExp | { file: string; re: RegExp }>;
  cssRulesFile?: string;
  /** Stylesheets read whole (comments left out). */
  cssFiles?: string[];
  /** Also read the classes written inside `className={cx(...)}` (the sign-in card uses them; ESS's home page lock was approved without, so it stays off there). */
  withCx?: boolean;
}

/** Gives a 16-character fingerprint of the classes and styles in these files, of the named stylesheet rules and, whole (comments left out), of any `cssFiles`. */
export function fingerprintOf(tsxFiles: string[], { cssRules = [], cssRulesFile = "src/app/globals.css", cssFiles = [], withCx = false }: FingerprintOptions = {}): string {
  const parts: string[] = [];
  for (const f of tsxFiles) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) parts.push(`${f} class ${(m[1] ?? m[2]).replace(/\s+/g, " ").trim()}`);
    if (withCx) for (const m of src.matchAll(/className=\{cx\(([\s\S]*?)\)\}/g)) parts.push(`${f} cx ${m[1].replace(/\s+/g, " ").trim()}`);
    for (const m of src.matchAll(/style=\{\{[\s\S]*?\}\}/g)) parts.push(`${f} style ${m[0].replace(/\s+/g, " ")}`);
  }
  const sheets = new Map<string, string>();
  const sheet = (f: string) => { if (!sheets.has(f)) sheets.set(f, readFileSync(f, "utf8")); return sheets.get(f)!; };
  for (const rule of cssRules) {
    const re = rule instanceof RegExp ? rule : rule.re;
    const m = sheet(rule instanceof RegExp ? cssRulesFile : rule.file).match(re);
    parts.push(`css ${m ? m[0].replace(/\s+/g, " ") : "MISSING " + re}`);
  }
  for (const f of cssFiles) parts.push(`css-file ${f} ${readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim()}`);
  return createHash("sha256").update(parts.join("\n")).digest("hex").slice(0, 16);
}
