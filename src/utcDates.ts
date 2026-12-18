// src/utcDates.ts   (dsp-shared: IMS and the Intranet share it; ESS keeps every time in "timestamptz" columns and does not need it)
//
// One rule for the database clock: a time is STORED as UTC and SHOWN in India (IST, see dates.ts).
// The apps run on two kinds of machine: Vercel (the zone is UTC) and my laptop (the zone is India). A column of type `timestamp without time zone` has no zone of its own, so the driver (node-pg) decided it:
//   reading : it read the stored clock time as the wall clock of the machine, so the same row was 5 hours 30 minutes apart on the two machines;
//   writing : it sent a Date as the wall clock of the machine ("2026-12-18T10:11:56+05:30") and Postgres dropped the "+05:30", so my laptop stored India time where Vercel stored UTC.
// installUtcDates() makes both directions UTC on every machine. I do NOT set the process zone (TZ): Vercel does not allow it and it would move every time already stored.
//
// The driver is handed in (`import pg from "pg"`), so this file needs no `pg` of its own.

import { DateTime } from "luxon";

/** Postgres type number of `timestamp without time zone`. */
export const TIMESTAMP_OID = 1114;

/** Reads "2026-12-18 04:41:56.706" (a stored clock time with no zone) as that moment in UTC. Null for null, and for "infinity" or a value that is not a time. */
export function parseNaiveAsUtc(value: string | null): Date | null {
  if (value === null) return null;
  const d = DateTime.fromSQL(value, { zone: "utc" });
  return d.isValid ? d.toJSDate() : null;
}

/** The little part of the `pg` module this file touches. */
export interface PgLike {
  types: { setTypeParser(oid: number, parse: (value: string) => unknown): void };
  defaults: { parseInputDatesAsUTC?: boolean };
}

/** Switches the driver to UTC in both directions. Call it once, before the first query (calling it again changes nothing). */
export function installUtcDates(pg: PgLike): void {
  pg.types.setTypeParser(TIMESTAMP_OID, (value: string) => parseNaiveAsUtc(value));
  pg.defaults.parseInputDatesAsUTC = true;
}
