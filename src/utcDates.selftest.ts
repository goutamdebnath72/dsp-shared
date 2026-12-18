// src/utcDates.selftest.ts   (dsp-shared)
// Run: npm test      (or: npx tsx src/utcDates.selftest.ts)   (also under TZ=Asia/Kolkata, TZ=UTC and TZ=America/New_York: the answers must not change)
import { createRequire } from "node:module";
import { installUtcDates, parseNaiveAsUtc, TIMESTAMP_OID, type PgLike } from "./utcDates";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

const iso = (d: Date | null) => (d ? d.toISOString() : null);
ok("a stored clock time is read as UTC, whatever zone the machine has", iso(parseNaiveAsUtc("2026-12-18 04:41:56.706")) === "2026-12-18T04:41:56.706Z");
ok("a stored time without a fraction is read the same way", iso(parseNaiveAsUtc("2026-12-18 04:41:56")) === "2026-12-18T04:41:56.000Z");
ok("the day and the year change read correctly", iso(parseNaiveAsUtc("2026-12-31 23:59:59")) === "2026-12-31T23:59:59.000Z");
ok("null stays null, and infinity or rubbish gives null, never an error", parseNaiveAsUtc(null) === null && parseNaiveAsUtc("infinity") === null && parseNaiveAsUtc("rubbish") === null);

const calls: Array<[number, (v: string) => unknown]> = [];
const fake: PgLike = { types: { setTypeParser: (oid, parse) => { calls.push([oid, parse]); } }, defaults: {} };
installUtcDates(fake);
ok("the parser is set for timestamp without time zone, and writing as UTC is switched on", calls.length === 1 && calls[0][0] === TIMESTAMP_OID && TIMESTAMP_OID === 1114 && fake.defaults.parseInputDatesAsUTC === true);
ok("the installed parser reads UTC", iso(calls[0][1]("2026-12-18 04:41:56.706") as Date) === "2026-12-18T04:41:56.706Z");

// The real driver, when this folder has it: a Date goes out as UTC.
try {
  const req = createRequire(import.meta.url);
  const pg = req("pg");
  const { prepareValue } = req("pg/lib/utils");
  installUtcDates(pg);
  ok("a Date is sent to the database as UTC, never as the wall clock of the machine", prepareValue(new Date(Date.UTC(2026, 11, 18, 4, 41, 56, 706))) === "2026-12-18T04:41:56.706+00:00");
} catch { /* this folder has no pg: the check above with the stand-in is enough */ }

console.log(`utcDates selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
