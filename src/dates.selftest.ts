// src/dates.selftest.ts   (dsp-shared)
// Run: npm test      (or: npx tsx src/dates.selftest.ts)   (also under TZ=UTC and TZ=America/New_York: the answers must not change)
import { DateTime } from "luxon";
import { IST, nowIso, nowSeconds, toDateTime, toIsoInstant } from "./dates";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

ok("nowIso is an ISO instant in UTC with milliseconds, within two seconds of the clock", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(nowIso()) && Math.abs(DateTime.fromISO(nowIso()).toMillis() - DateTime.now().toMillis()) < 2000);
ok("a date without a time is that calendar day read in UTC, so no zone can move it by a day", toDateTime("2026-02-05").toISODate() === "2026-02-05" && toDateTime("2026-02-05").zoneName === "UTC");
ok("a date without a time can be read in India when asked", toDateTime("2026-02-05", IST).zoneName === IST);
ok("an ISO instant with an offset keeps its instant", toIsoInstant("2026-10-31T16:00:05+05:30") === "2026-10-31T10:30:05.000Z");
ok("something that is not a date gives null, never a thrown error", toIsoInstant("not a date") === null && toIsoInstant("") === null && toIsoInstant(null) === null && toIsoInstant("2026-02-30") === null);
ok("a leap day is a real day and 30 February is not", toDateTime("2024-02-29").isValid && !toDateTime("2026-02-30").isValid);
ok("the last day of a month and the year change read correctly in India", toDateTime("2026-12-31T23:59:59+05:30").setZone(IST).toFormat("yyyy-LL-dd") === "2026-12-31" && toDateTime("2026-12-31T19:00:00Z").setZone(IST).toFormat("yyyy-LL-dd") === "2027-01-01");
ok("nowSeconds is whole seconds since 1970, within two seconds of the clock", Number.isInteger(nowSeconds()) && Math.abs(nowSeconds() - DateTime.now().toSeconds()) < 2);

console.log(`dates selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
