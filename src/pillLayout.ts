// src/pillLayout.ts   (dsp-shared)
//
// The arithmetic of the pill column chart (PillColumns.tsx), alone so it can be tested (a different file NAME, not only a different capital: macOS and Windows would take PillColumns.tsx and pillColumns.ts for one file): how tall each bar is, and which one is the accent. PURE.
// Exports: PILL_MIN_PCT, pillLayout(values).

/** A bar is never shorter than this share of the plot's height (it would stop looking like a pill). */
export const PILL_MIN_PCT = 10;

/** For a list of values (null = nothing yet): `pct` is the height of each bar in percent of the plot (null for no bar), `peak` is the index of the tallest bar (the first of equal ones; -1 when no bar has a value above zero). */
export function pillLayout(values: (number | null)[]): { pct: (number | null)[]; peak: number } {
  const max = Math.max(1e-9, ...values.map((v) => (v !== null && Number.isFinite(v) ? v : 0)));
  const pct = values.map((v) => (v === null || !Number.isFinite(v) ? null : Math.min(100, Math.max(PILL_MIN_PCT, (Math.max(v, 0) / max) * 100))));
  let peak = -1;
  values.forEach((v, i) => { if (v !== null && Number.isFinite(v) && v > 0 && (peak < 0 || v > (values[peak] as number))) peak = i; });
  return { pct, peak };
}
