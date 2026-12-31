// src/calendarDates.ts
//
// THE DATE MATHS OF THE SHARED CALENDAR (DateCalendar.tsx), kept apart so it is tested without a browser and no date library is needed in the page.
// A day is always the text "yyyy-MM-dd" (what a date input holds); it never carries a clock or a zone, so a day can never slip across midnight. Weeks start on Sunday and end on Saturday (my request, 2026-12-31; the first version I copied started on Monday).
// "Today" is the day in India (UTC+5:30), the same everywhere, whatever the zone of the computer in front of the user.

export type Ymd = string;

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
/** The one-letter heads of the week strip, Sunday first; the first and the last (Sunday and Saturday) are drawn in the accent colour. */
export const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"] as const;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** A day as year, month (1-12) and day of month; null for text that is not a real calendar day (2026-02-30 is not). */
export function parseYmd(text: string | null | undefined): { y: number; m: number; d: number } | null {
  const hit = RE.exec(text ?? "");
  if (!hit) return null;
  const y = Number(hit[1]), m = Number(hit[2]), d = Number(hit[3]);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? { y, m, d } : null;
}

export const isYmd = (text: string | null | undefined): text is Ymd => parseYmd(text) !== null;

const atUtc = (ymd: Ymd): number => {
  const p = parseYmd(ymd);
  if (!p) throw new Error(`not a day: ${ymd}`);
  return Date.UTC(p.y, p.m - 1, p.d);
};

const fromUtc = (ms: number): Ymd => {
  const t = new Date(ms);
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};

export const makeYmd = (y: number, m: number, d: number): Ymd => fromUtc(Date.UTC(y, m - 1, d));

/** The day in India at this moment. */
export const todayYmd = (at: number = Date.now()): Ymd => fromUtc(at + IST_OFFSET_MS);

export const addDays = (ymd: Ymd, n: number): Ymd => fromUtc(atUtc(ymd) + n * DAY_MS);

/** A month later or earlier, keeping the day of the month where it exists and otherwise the last day of that month (31 January + 1 month = 28 February). */
export function addMonths(ymd: Ymd, n: number): Ymd {
  const p = parseYmd(ymd);
  if (!p) throw new Error(`not a day: ${ymd}`);
  const index = p.y * 12 + (p.m - 1) + n;
  const y = Math.floor(index / 12), m = (index % 12 + 12) % 12 + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return makeYmd(y, m, Math.min(p.d, last));
}

/** 0 for Sunday up to 6 for Saturday. */
export const weekdayIndex = (ymd: Ymd): number => new Date(atUtc(ymd)).getUTCDay();

export const sundayOf = (ymd: Ymd): Ymd => addDays(ymd, -weekdayIndex(ymd));

/** The seven days of the week that holds this day, Sunday first. */
export const weekOf = (ymd: Ymd): Ymd[] => {
  const sunday = sundayOf(ymd);
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i));
};

/** Every week that touches the month of this day, Sunday first, seven days each; the days of the neighbouring months that fill the first and last week are in the rows too (the calendar shows them faded). 4 to 6 rows. */
export function monthRows(ymd: Ymd): Ymd[][] {
  const p = parseYmd(ymd);
  if (!p) throw new Error(`not a day: ${ymd}`);
  const first = makeYmd(p.y, p.m, 1);
  const last = makeYmd(p.y, p.m, new Date(Date.UTC(p.y, p.m, 0)).getUTCDate());
  const rows: Ymd[][] = [];
  for (let sunday = sundayOf(first); sunday <= last; sunday = addDays(sunday, 7)) rows.push(weekOf(sunday));
  return rows;
}

export const sameMonth = (a: Ymd, b: Ymd): boolean => a.slice(0, 7) === b.slice(0, 7);

/** Which row of monthRows(ymd) holds this day. */
export const rowOfDay = (rows: Ymd[][], ymd: Ymd): number => Math.max(0, rows.findIndex((r) => r.includes(ymd)));

/** True when the day is inside the earliest and latest day the field allows (either limit may be missing). */
export const inRange = (ymd: Ymd, min?: Ymd | null, max?: Ymd | null): boolean => (!isYmd(min) || ymd >= min) && (!isYmd(max) || ymd <= max);

/** The nearest allowed day: the day itself when it is allowed, else the earliest or the latest. */
export const clampDay = (ymd: Ymd, min?: Ymd | null, max?: Ymd | null): Ymd => (isYmd(min) && ymd < min ? min : isYmd(max) && ymd > max ? max : ymd);

export const dayOfMonth = (ymd: Ymd): number => parseYmd(ymd)?.d ?? 0;
export const dayName = (ymd: Ymd): string => DAY_NAMES[weekdayIndex(ymd)];
export const monthAndYear = (ymd: Ymd): string => { const p = parseYmd(ymd); return p ? `${MONTH_NAMES[p.m - 1]} ${p.y}` : ""; };
export const isWeekend = (ymd: Ymd): boolean => weekdayIndex(ymd) === 0 || weekdayIndex(ymd) === 6;

/** The text a screen reader says for a day: "Friday, 25 December 2026". */
export const spokenDay = (ymd: Ymd): string => { const p = parseYmd(ymd); return p ? `${dayName(ymd)}, ${p.d} ${MONTH_NAMES[p.m - 1]} ${p.y}` : ""; };
