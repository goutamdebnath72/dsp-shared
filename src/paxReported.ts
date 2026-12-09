// src/paxReported.ts
//
// THE SECOND LIST OF PAX NUMBERS, AND HOW IT JOINS THE FIRST FOR EVERY APP. The master directory (public.pax_directory) is kept by the HOD of C&IT and the people the HOD delegates. Alongside it IMS keeps what people actually typed when raising incidents
// (ims.location_pax: department, place, PAX, one row for each different day it was seen; never a person). An app that answers a PAX question (the intranet's omnibar, the IMS Raise form) uses BOTH, and this file is the one rule for the second list:
//   - a number counts as "reported" only after it was seen on PAX_CONFIRM_DAYS different days (a one-off typing slip never reaches that);
//   - a number the master already holds is left out (the master says where it belongs, and that is the answer);
//   - what remains is shaped like a directory line, so it matches and prints like one, and an app tells the person that it is REPORTED, not yet checked by the directory's keepers.
// Pure; each app reads its own rows from the database (the layers differ), then calls this.
import type { PaxDirectoryRow } from "./paxMatch";

/** A reported PAX is used only after it has been seen on this many different days at that place. */
export const PAX_CONFIRM_DAYS = 2;

/** What an app says next to a reported number. */
export const REPORTED_NOTE = "Reported by IMS users; not yet in the PAX directory";

/** One reported number at one place of one department: how many different days it was seen. */
export interface ReportedSighting {
  deptName: string;
  location: string;
  number: string;
  days: number;
}

/** The reported numbers that are good enough to answer with, as directory lines (department, place, number), in a steady order. */
export function reportedLines(sightings: readonly ReportedSighting[], masterNumbers: Iterable<string>): PaxDirectoryRow[] {
  const inMaster = new Set(masterNumbers);
  const seen = new Set<string>();
  const out: PaxDirectoryRow[] = [];
  for (const s of sightings) {
    const number = String(s.number ?? "").trim();
    if (!/^4\d{4}$/.test(number) || s.days < PAX_CONFIRM_DAYS || inMaster.has(number)) continue;
    const deptName = String(s.deptName ?? "").trim();
    const location = String(s.location ?? "").trim();
    const key = `${deptName.toLowerCase()}|${location.toLowerCase()}|${number}`;
    if (!deptName || seen.has(key)) continue;
    seen.add(key);
    out.push({ deptName, location, number });
  }
  return out.sort((a, b) => a.deptName.localeCompare(b.deptName) || a.location.localeCompare(b.location) || a.number.localeCompare(b.number));
}
