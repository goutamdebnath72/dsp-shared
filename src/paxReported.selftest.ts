// src/paxReported.selftest.ts
// Run: npm test      (or: npx tsx src/paxReported.selftest.ts)
import { PAX_CONFIRM_DAYS, REPORTED_NOTE, reportedLines } from "./paxReported";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ""}`); } };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const S = (deptName: string, location: string, number: string, days: number) => ({ deptName, location, number, days });

ok("a number counts only after it was seen on two different days", PAX_CONFIRM_DAYS === 2 && same(reportedLines([S("Civil", "STORE YARD", "45555", 1), S("Civil", "STORE YARD", "45556", 2)], []), [{ deptName: "Civil", location: "STORE YARD", number: "45556" }]));
ok("a number the master holds is left out, wherever it is", same(reportedLines([S("Civil", "YARD", "40926", 5), S("Civil", "YARD", "45556", 5)], ["40926"]), [{ deptName: "Civil", location: "YARD", number: "45556" }]));
ok("a number that is not a PAX (five digits, starting with 4) is never offered", reportedLines([S("A", "B", "9434791234", 9), S("A", "B", "12345", 9), S("A", "B", "4204", 9)], []).length === 0);
ok("a line without a department is dropped, and a repeat is one line", same(reportedLines([S("", "B", "45555", 3), S("Civil", "B", "45555", 3), S("civil", "b", "45555", 4)], []), [{ deptName: "Civil", location: "B", number: "45555" }]));
ok("lines come in a steady order", same(reportedLines([S("Stores", "Y", "45557", 2), S("Civil", "Z", "45556", 2), S("Civil", "A", "45558", 2)], []).map((r) => r.number), ["45558", "45556", "45557"]));
ok("the note says that it is reported, not checked", /Reported by IMS users/.test(REPORTED_NOTE));
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
