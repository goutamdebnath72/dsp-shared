// src/designation.ts   (dsp-shared)
//
// HOW A PERSON'S DESIGNATION IS WRITTEN NEXT TO THE NAME, for every DSP app: pure (no screen, no database). Officers want to see their designation wherever their name is used, and it must be the CURRENT one, so it is never written in an app's code: the app reads it from the shared people table (public."user".designation) every time, and this file only decides how it is shown.
//   - An executive's designation is shown short where the plant says it short: "General Manager" -> "GM", "Asst. General Manager" -> "AGM", "Dy. Manager" -> "Dy. Mgr", "Asst. Manager" -> "Asst. Mgr". Anything else is shown as the table has it ("Sr. Manager", "Medical Officer").
//   - "Dy. Mgr" and "Asst. Mgr", not "DM" and "AM" (the owner's choice, 2026-12-14): DM and AM mean other things to most readers (direct message, District Magistrate, morning); "Mgr." is the usual short form of Manager.
//   - A non-executive has a pay GRADE in that column ("S-11", "S-4"...), which is not a designation: nothing is shown. An empty value or "N/A" shows nothing either.
//   - A name without a designation is written as it is (never "NAME, null").
//   - SENIORITY (`designationRank`): the plant's ladder, highest first: Executive Director, Chief General Manager, General Manager, Dy. General Manager, Asst. General Manager, Sr. Manager, Manager, Dy. Manager, Asst. Manager, Management Trainee; then the grades of non-executives, S-11 down to S-1. Used where two people act at once and the senior one's act stands (IMS: the first reply). Anything not on the ladder ranks 0.
// Tested by designation.selftest.ts. To add a short form, add it to SHORT, nowhere else.

const SHORT: Readonly<Record<string, string>> = {
  "general manager": "GM",
  "asst. general manager": "AGM",
  "dy. general manager": "DGM",
  "chief general manager": "CGM",
  "executive director": "ED",
  "asst. manager": "Asst. Mgr",
  "dy. manager": "Dy. Mgr",
  "sr. manager": "Sr. Manager",
};

/** The pay grade of a non-executive: "S-11", "S-4"... */
const GRADE = /^s\s*-?\s*\d{1,2}$/i;

/** What to show next to the name, or null when nothing is to be shown. */
export function officerDesignation(raw: string | null | undefined): string | null {
  const text = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (!text || /^n\/?a$/i.test(text) || GRADE.test(text)) return null;
  return SHORT[text.toLowerCase()] ?? text;
}

/** "RAKESH OJHA, GM", or just the name when there is no designation to show. */
export function nameWithDesignation(name: string | null | undefined, raw: string | null | undefined): string {
  const n = String(name ?? "").trim();
  const d = officerDesignation(raw);
  return n && d ? `${n}, ${d}` : n;
}

/** The plant's ladder of designations, lowest first; the rank of a designation is its place here (an executive is always above every grade). */
const LADDER: readonly string[] = ["management trainee", "asst. manager", "dy. manager", "manager", "sr. manager", "asst. general manager", "dy. general manager", "general manager", "chief general manager", "executive director"];
/** Grades of non-executives sit below the whole ladder: S-1 is 1 ... S-11 is 11. */
const GRADE_NUMBER = /^s\s*-?\s*(\d{1,2})$/i;
const GRADE_TOP = 11;

/** How senior a designation is: bigger is more senior. A pay grade ("S-11") ranks by its number below every executive designation; an unknown, empty or "N/A" value ranks 0 (junior to all). */
export function designationRank(raw: string | null | undefined): number {
  const text = String(raw ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const grade = GRADE_NUMBER.exec(text);
  if (grade) return Math.min(Number(grade[1]), GRADE_TOP);
  const at = LADDER.indexOf(text);
  return at < 0 ? 0 : GRADE_TOP + 1 + at;
}
