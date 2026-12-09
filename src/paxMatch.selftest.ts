// src/paxMatch.selftest.ts
// Run: npm test      (or: npx tsx src/paxMatch.selftest.ts)
import { editDistance, matchToken, normalizePax, paxForPlace, rowTokens, type PaxDirectoryRow } from "./paxMatch";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ""}`); } };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

ok("the words are read without marks, accents or case, and & is 'and'", normalizePax("C & IT (Console)") === "c and it console" && normalizePax("  Café-Zone ") === "cafe zone");
ok("a one- or two-letter piece is also joined to its neighbour (C & IT is also cit)", rowTokens({ deptName: "C & IT", location: "" }).has("cit"));
ok("a swap is one edit", editDistance("gate", "gtae") === 1);
ok("exact, prefix and slip are told apart; a short word allows no slip", matchToken("gate", new Set(["gate"]))?.kind === "exact" && matchToken("hosp", new Set(["hospital"]))?.kind === "prefix" && matchToken("servise", new Set(["service"]))?.kind === "fuzzy" && matchToken("gat", new Set(["get"])) === null);

const DIR: PaxDirectoryRow[] = [
  { deptName: "CISF", location: "Tumla Gate", number: "40926" },
  { deptName: "CISF", location: "Tumla Gate", number: "42043" },
  { deptName: "CISF", location: "", number: "42999" },
  { deptName: "Stores", location: "Main Gate", number: "42555" },
  { deptName: "Stores", location: "", number: "42556" },
  { deptName: "Weigh Bridge", location: "60T", number: "40173" },
  { deptName: "Civil (A - Zone)", location: "", number: "45221" },
  { deptName: "Odd", location: "Odd place", number: "1234" },
];
ok("a place that the directory names gives all its numbers, and not the department-only line", same(paxForPlace(DIR, "CISF", "TUMLA GATE"), ["40926", "42043"]));
ok("a longer typed phrase around the place still fits", same(paxForPlace(DIR, "CISF", "NEAR TUMLA GATE CABIN 2"), ["40926", "42043"]));
ok("a spelling slip still fits", same(paxForPlace(DIR, "CISF", "TUMLA GAET"), ["40926", "42043"]));
ok("the department's own name counts too: Stores (Main Gate) fits its Main Gate line, and not the other stores", same(paxForPlace(DIR, "Stores (Main Gate)", "STORE YARD"), ["42555"]));
ok("a place the directory does not name falls back to the department-only line", same(paxForPlace(DIR, "CISF", "PLANT ROAD"), ["42999"]));
ok("another department's numbers are never offered", paxForPlace(DIR, "Civil", "TUMLA GATE").every((n) => n !== "40926" && n !== "42043"));
ok("a department with no line gets nothing", same(paxForPlace(DIR, "Mechanical", "SHOP"), []));
ok("an empty place gets nothing", same(paxForPlace(DIR, "CISF", "   "), []));
ok("a number that is not five digits is never offered", !paxForPlace(DIR, "Odd", "ODD PLACE").includes("1234"));
ok("a number is offered once, however many rows give it", same(paxForPlace([...DIR, { deptName: "CISF", location: "Tumla Gate", number: "40926" }], "CISF", "TUMLA GATE"), ["40926", "42043"]));
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
