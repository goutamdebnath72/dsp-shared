// src/citName.ts
//
// HOW "C&IT" IS WRITTEN WHEREVER IT IS SHOWN, in the three apps: exactly "C&IT". The employee tables and the department lists hold it in several spellings ("C & IT", "C & IT (TECH)", "c&it", "C &IT"), and the owner's rule is one spelling on every screen. This changes only what a screen PRINTS; the stored names are never rewritten (a department is found by its CODE, and the old name filters still match their stored text).
// Only the whole word is touched: "C & IT (TECH)" becomes "C&IT (TECH)", while words that merely contain it ("ETC & ITEM") stay as they are.

/** The text with every spelling of C & IT written as "C&IT". Anything that is not text (null, undefined) comes back as "". */
export function citName(text: string | null | undefined): string {
  if (text == null) return "";
  return String(text).replace(/(^|[^A-Za-z0-9])C\s*&\s*IT(?![A-Za-z0-9])/gi, "$1C&IT");
}
