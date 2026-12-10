// src/sizingGuard.selftest.ts
// Run: npm test      (or: npx tsx src/sizingGuard.selftest.ts)
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { filesUnder, pxOffenders } from "./sizingGuard";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

const dir = mkdtempSync(path.join(tmpdir(), "sizing-"));
mkdirSync(path.join(dir, "sub"));
const w = (f: string, s: string) => writeFileSync(path.join(dir, f), s);
w("a.css", `/* a comment may say 17px */\n.a { width: 12px; border: 1px solid red; }\n.b { height: 2.5rem; }\n`);
w("sub/b.tsx", `// a whole-line comment: 18px\nexport const B = () => <div className="text-[11px] w-[0.5rem] border-b-[3px]" />;\n`);
w("sub/c.tsx", `const x = "--breakpoint-lg: 1500px";\nconst y = 1.5px;\n`);
w("skip.selftest.tsx", `const z = "99px";`);
const files = filesUnder([dir]);

ok("it finds stylesheets and components, and leaves selftests alone", files.length === 3 && !files.some((f) => f.includes("selftest")));
const found = pxOffenders(files);
ok("a fixed px size in a stylesheet is found, with its line", found.some((f) => f.endsWith("a.css:2 12px")));
ok("a px class in a component is found", found.some((f) => f.endsWith("b.tsx:2 11px")) && found.some((f) => f.endsWith("b.tsx:2 3px")));
ok("1px hairlines, rem sizes, comments and breakpoint lines are not", !found.some((f) => f.includes("a.css:1") || f.includes("a.css:3") || f.includes("17px") || f.includes("18px") || f.includes("1500px")) && !found.some((f) => f.endsWith(" 1px")));
ok("a decimal px size is found", found.some((f) => f.endsWith("c.tsx:2 1.5px")));
ok("an app can allow a line or a value", pxOffenders(files, { allow: [/--breakpoint/, /className=/], okValues: ["1", "12", "1.5"] }).length === 0);

console.log(`sizingGuard selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
