// src/themeSwitchOfTheDay.ts   (dsp-shared)
//
// Which light/dark switch is shown today (my request, 2026-12-27): on an EVEN date of the month the pixel switch (PixelSwitchButton.tsx, the one chosen on 2026-12-11), on an ODD date the glass switch (GlassSwitchButton.tsx, copied from the owner's video).
// The date is the date in India (IST, UTC+5:30, no daylight saving), worked out from the instant itself, so a server in another time zone and a browser anywhere agree on it and the page never differs between the two.
// No framework inside, so the rule can be tested alone. Exports: SwitchKind, switchDayInIndia(at), switchKindOn(at).

export type SwitchKind = "pixel" | "glass";

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/** The day of the month (1 to 31) it is in India at this instant (a Date or milliseconds). */
export function switchDayInIndia(at: Date | number): number {
  const ms = typeof at === "number" ? at : at.getTime();
  return new Date(ms + IST_OFFSET_MS).getUTCDate();
}

/** "glass" on an odd date, "pixel" on an even date. */
export function switchKindOn(at: Date | number): SwitchKind {
  return switchDayInIndia(at) % 2 === 1 ? "glass" : "pixel";
}
