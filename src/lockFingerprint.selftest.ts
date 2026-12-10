// src/lockFingerprint.selftest.ts
// Run: npm test      (or: npx tsx src/lockFingerprint.selftest.ts)
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fingerprintOf } from "./lockFingerprint";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

const dir = mkdtempSync(path.join(tmpdir(), "fp-"));
const tsx = path.join(dir, "Page.tsx");
const css = path.join(dir, "page.css");
const write = (f: string, s: string) => writeFileSync(f, s);
write(tsx, `export const A = () => <div className="p-4 text-sm" style={{ margin: 3 }}>Hello</div>;`);
write(css, `/* a comment */ .x { color: red; }`);
const base = fingerprintOf([tsx], { cssFiles: [css] });

ok("a fingerprint is 16 hex characters", /^[0-9a-f]{16}$/.test(base));
ok("the same files give the same fingerprint", base === fingerprintOf([tsx], { cssFiles: [css] }));
write(tsx, `export const A = () => <div className="p-4 text-sm" style={{ margin: 3 }}>Reworded text</div>;`);
ok("a reworded text does not change it", base === fingerprintOf([tsx], { cssFiles: [css] }));
write(css, `/* another comment */ .x { color: red; }`);
ok("a changed comment does not change it", base === fingerprintOf([tsx], { cssFiles: [css] }));
write(tsx, `export const A = () => <div className="p-5 text-sm" style={{ margin: 3 }}>Hello</div>;`);
ok("a changed class changes it", base !== fingerprintOf([tsx], { cssFiles: [css] }));
write(tsx, `export const A = () => <div className="p-4 text-sm" style={{ margin: 4 }}>Hello</div>;`);
ok("a changed style changes it", base !== fingerprintOf([tsx], { cssFiles: [css] }));
write(tsx, `export const A = () => <div className="p-4 text-sm" style={{ margin: 3 }}>Hello</div>;`);
write(css, `.x { color: blue; }`);
ok("a changed stylesheet rule changes it", base !== fingerprintOf([tsx], { cssFiles: [css] }));
write(css, `.x { color: red; }`);
write(tsx, `export const A = () => <div className={cx("a", "b")}>Hello</div>;`);
ok("classes inside cx(...) are read only when asked", fingerprintOf([tsx]) !== fingerprintOf([tsx], { withCx: true }));
write(tsx, `export const A = () => <div className="p-4">Hi</div>;`);
const rules = path.join(dir, "globals.css");
write(rules, `.card { padding: 4px; } .other { margin: 0; }`);
const withRule = fingerprintOf([tsx], { cssRules: [/\.card\s*\{[^}]*\}/], cssRulesFile: rules });
write(rules, `.card { padding: 5px; } .other { margin: 0; }`);
ok("a named rule of the shared stylesheet is part of it", withRule !== fingerprintOf([tsx], { cssRules: [/\.card\s*\{[^}]*\}/], cssRulesFile: rules }));
ok("a rule that is not named is not", fingerprintOf([tsx], { cssRules: [/\.other\s*\{[^}]*\}/], cssRulesFile: rules }) === fingerprintOf([tsx], { cssRules: [/\.other\s*\{[^}]*\}/], cssRulesFile: rules }));
ok("a named rule that has vanished is noticed", fingerprintOf([tsx], { cssRules: [/\.gone\s*\{[^}]*\}/], cssRulesFile: rules }) !== withRule);
const other = path.join(dir, "scale.css");
write(other, `html { font-size: 1rem; } .card { padding: 5px; }`);
const viaObject = fingerprintOf([tsx], { cssRules: [{ file: other, re: /html\s*\{[^}]*\}/ }, /\.card\s*\{[^}]*\}/], cssRulesFile: rules });
write(rules, `.card { padding: 5px; } .other { margin: 0; }`);
ok("a rule can be read from another stylesheet, in the order given", viaObject === fingerprintOf([tsx], { cssRules: [{ file: other, re: /html\s*\{[^}]*\}/ }, /\.card\s*\{[^}]*\}/], cssRulesFile: rules }));
write(other, `html { font-size: 2rem; } .card { padding: 5px; }`);
ok("and a change in that other stylesheet changes the fingerprint", viaObject !== fingerprintOf([tsx], { cssRules: [{ file: other, re: /html\s*\{[^}]*\}/ }, /\.card\s*\{[^}]*\}/], cssRulesFile: rules }));

console.log(`lockFingerprint selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
