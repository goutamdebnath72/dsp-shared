// src/pdfSafety.ts   (dsp-shared, used by the intranet's circular and announcement uploads and by ESS's medical-bill upload)
//
// A PDF CAN CARRY PROGRAMS: JavaScript that runs when it is opened, an action that launches a file, an embedded file, a movie or a form that posts to another site. The notices, circulars and scanned bills that these apps accept never need any of them.
// `pdfActiveContent` reads the bytes of an uploaded PDF and names the first of those it finds, or gives null for a plain document. The file is then refused with a sentence that says why.
// It also reads names written in the PDF's #-escape ("/J#61vaScript" is "/JavaScript"), which is the usual way to hide one.
// THE HONEST LIMIT: a name that sits inside a compressed object stream cannot be seen without unpacking the file, so this is a first screen and not a virus scanner. The picture of the whole protection: only signed-in people with the right to upload can send a file
// (and ESS's bills are read by the hospital staff in the app's own PDF reader, pdf.js, which does not run a PDF's scripts); a real antivirus scan at the file store would close the rest.
// Exports: pdfActiveContent. Pure; tested by pdfSafety.selftest.ts.

/** The names of PDF actions and objects that run or fetch something. Each is matched as a whole name (what follows must not continue the name). */
const ACTIVE_NAMES = ["JavaScript", "JS", "Launch", "EmbeddedFile", "EmbeddedFiles", "RichMedia", "SubmitForm", "ImportData", "GoToR", "GoToE", "Movie", "Sound", "XFA"] as const;

/** Writes the #xx escapes of PDF names as the characters they stand for, so "/J#61vaScript" is read as "/JavaScript". */
function unescapeNames(text: string): string {
  return text.replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
}

/** The name of the first active element found (for example "JavaScript"), or null when the file shows none. */
export function pdfActiveContent(bytes: Uint8Array | Buffer): string | null {
  const text = unescapeNames(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("latin1"));
  for (const name of ACTIVE_NAMES) {
    // a PDF name ends at a space, a delimiter ( ) < > [ ] { } / % or the end
    if (new RegExp(`/${name}(?=[\\s()<>\\[\\]{}/%]|$)`).test(text)) return name;
  }
  return null;
}
