// src/citName.selftest.ts
// Run: npm test      (or: npx tsx src/citName.selftest.ts)
import { citName } from "./citName";

let pass = 0, fail = 0;
const is = (name: string, got: string, want: string) => { if (got === want) pass++; else { fail++; console.log(`FAIL ${name}: got "${got}", wanted "${want}"`); } };

is("spaced", citName("C & IT"), "C&IT");
is("spaced with a branch", citName("C & IT (TECH)"), "C&IT (TECH)");
is("already right", citName("C&IT"), "C&IT");
is("lower case", citName("c&it"), "C&IT");
is("one side spaced", citName("C &IT"), "C&IT");
is("inside a sentence", citName("Raised to C & IT today"), "Raised to C&IT today");
is("twice", citName("C & IT and C & IT (TECH)"), "C&IT and C&IT (TECH)");
is("a bracket in front", citName("(C & IT)"), "(C&IT)");
is("a word that merely contains it is left alone", citName("ETC & ITEM"), "ETC & ITEM");
is("a longer word after is left alone", citName("C & ITALY"), "C & ITALY");
is("other departments are untouched", citName("SMS-CCP (OPRN)"), "SMS-CCP (OPRN)");
is("null", citName(null), "");
is("undefined", citName(undefined), "");

console.log(`citName selftest: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
