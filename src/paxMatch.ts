// src/paxMatch.ts
//
// HOW THE ONE PAX DIRECTORY (public.pax_directory, kept by the HOD of C&IT and the people the HOD delegates, in the intranet's PAX panel) IS READ BY WORDS, FOR EVERY APP. Pure: no database, no clock, so it is tested offline (paxMatch.selftest.ts).
// The directory writes a department and a place as free text ("Civil (A - Zone)", "Main Gate (IN)", "C & IT"), and people type them the same free way, with spelling slips and abbreviations. This file is the single place that knows how such words match:
//   normalizePax / rowTokens / editDistance / matchToken   the word rules (moved here from the intranet's own matcher, which now imports them: its question answering is unchanged)
//   paxForPlace                                            which directory numbers belong to the place a person typed, for a given department (the IMS Raise form's Contact Number box)

/** The two free-text parts of a directory row, and its printed name when it has one. */
export interface PaxNameFields {
  label?: string;
  deptName: string;
  location: string;
}

/** A directory row as the IMS reads it: department, place (may be empty) and the number. */
export interface PaxDirectoryRow {
  deptName: string;
  location: string;
  number: string;
}

// ---- text ----------------------------------------------------------------------------------------

/** I lower-case the text, remove accents, read "&" as "and" and turn every other mark into a space: "C & IT (Console)" -> "c and it console". */
export function normalizePax(s: string): string {
  return String(s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Filler of the ROWS: I drop only the joining words. */
export const ROW_STOP = new Set(["and", "of", "the", "at", "for", "s"]); // I keep "in": it is the IN of "Main Gate (IN)"

export const rowTokens = (r: PaxNameFields): Set<string> => {
  const out = new Set<string>();
  const parts = [r.label ?? "", r.deptName, r.location].map(normalizePax).filter(Boolean);
  for (const p of parts) {
    const toks = p.split(" ").filter((t) => t && !ROW_STOP.has(t));
    toks.forEach((t) => out.add(t));
    // "C & IT" is also typed "cit" and "L & D" as "ld", so I add the joined neighbours of a one- or two-letter piece as tokens too
    for (let i = 0; i + 1 < toks.length; i++) if (toks[i].length <= 2 || toks[i + 1].length <= 2) out.add(toks[i] + toks[i + 1]);
  }
  return out;
};

// ---- fuzzy ---------------------------------------------------------------------------------------

/** Edit distance with swapped neighbours counted as one edit (optimal string alignment); I stop early above `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

/** How many spelling slips a word of this length may have: I allow none in short words, and a 4-letter word must keep its first letter (gate is never date). */
const allowedEdits = (len: number): number => (len <= 3 ? 0 : len <= 7 ? 1 : 2);

export type TokenHit = { kind: "exact" | "prefix" | "fuzzy"; hit: string };

/** Does one word of the question match one of the row's words? I accept an exact match, a prefix ("hosp" for "hospital", "services" for "service"), or a spelling slip. */
export function matchToken(q: string, tokens: Set<string>): TokenHit | null {
  if (tokens.has(q)) return { kind: "exact", hit: q };
  // A short number and the same number with one letter after it are the same gate (my rule, 31 Oct 2026): "gate no 2" = "Gate No. 2A", and "2a" = "2"
  const num = /^(\d{1,2})[a-z]?$/.exec(q);
  if (num) {
    for (const t of tokens) {
      const m = /^(\d{1,2})[a-z]?$/.exec(t);
      if (m && m[1] === num[1]) return { kind: "prefix", hit: t };
    }
  }
  if (q.length >= 4) {
    for (const t of tokens) {
      if (t.startsWith(q)) return { kind: "prefix", hit: t };
      if (t.length >= 4 && q.startsWith(t) && q.length - t.length <= 2) return { kind: "prefix", hit: t };
    }
  }
  const max = allowedEdits(q.length);
  if (max > 0) {
    let best: { t: string; d: number } | null = null;
    for (const t of tokens) {
      if (t.length < 3 || /^\d+$/.test(t) || /^\d+$/.test(q)) continue;
      if (q.length === 4 && t[0] !== q[0]) continue;
      const d = editDistance(q, t, max);
      if (d <= max && (!best || d < best.d)) best = { t, d };
    }
    if (best) return { kind: "fuzzy", hit: best.t };
  }
  return null;
}

// ---- a typed place ---------------------------------------------------------------------------------

/** The plain words of a row's department and place (no joining words). */
const rowWords = (r: PaxDirectoryRow): string[] => [r.deptName, r.location].flatMap((p) => normalizePax(p).split(" ")).filter((t) => t && !ROW_STOP.has(t));

/**
 * THE DIRECTORY NUMBERS THAT BELONG TO A TYPED PLACE. A directory row fits when EVERY word of its department and place is found in what the person gave: their department's name and the place they typed (a spelling slip, an abbreviation or a longer
 * phrase around it does not matter: "Stores (Main Gate)" fits "MAIN GATE STORES YARD"). The directory is short and the typed place is long, so the rows' words are looked for in the typed words, never the other way round.
 * A row that names a place is the more exact answer, so when any such row fits, the rows that name only a department are left out. A row with neither word fits nothing. Numbers come once each, in the directory's order of the rows' own words (more words = more exact first).
 */
export function paxForPlace(rows: readonly PaxDirectoryRow[], departmentName: string, place: string): string[] {
  if (!normalizePax(place)) return [];
  const have = rowTokens({ deptName: departmentName, location: place });
  const fits = rows
    .map((row) => ({ row, words: rowWords(row) }))
    .filter(({ row, words }) => /^\d{5}$/.test(row.number) && words.length > 0 && words.every((w) => matchToken(w, have)));
  const placed = fits.filter(({ row }) => normalizePax(row.location));
  const chosen = (placed.length > 0 ? placed : fits).sort((a, b) => b.words.length - a.words.length);
  return Array.from(new Set(chosen.map(({ row }) => row.number)));
}
