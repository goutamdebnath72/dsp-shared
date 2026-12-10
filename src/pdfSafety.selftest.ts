// src/pdfSafety.selftest.ts
// Run: npm test      (or: npx tsx src/pdfSafety.selftest.ts)
import { pdfActiveContent } from "./pdfSafety";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };
const pdf = (body: string) => Buffer.from(`%PDF-1.4\n${body}\n%%EOF`, "latin1");

ok("a plain document (pages, fonts, a link to another page) passes", pdfActiveContent(pdf("1 0 obj << /Type /Catalog /Pages 2 0 R /OpenAction [3 0 R /Fit] >> endobj 2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj")) === null);
ok("a plain URI link passes (reading a notice may open a web address the reader clicks)", pdfActiveContent(pdf("<< /S /URI /URI (https://www.sail.co.in) >>")) === null);
ok("JavaScript is found", pdfActiveContent(pdf("<< /S /JavaScript /JS (app.alert(1)) >>")) === "JavaScript");
ok("a short /JS entry is found", pdfActiveContent(pdf("<< /Type /Action /JS(app.alert(1)) >>")) === "JS");
ok("a launch action is found", pdfActiveContent(pdf("<< /S /Launch /F (cmd.exe) >>")) === "Launch");
ok("an embedded file is found", pdfActiveContent(pdf("<< /Type /EmbeddedFile /Length 3 >>")) === "EmbeddedFile");
ok("a form that posts elsewhere is found", pdfActiveContent(pdf("<< /S /SubmitForm /F << /FS /URL /F (http://x) >> >>")) === "SubmitForm");
ok("a name hidden with #-escapes is read as what it is", pdfActiveContent(pdf("<< /S /J#61vaScr#69pt >>")) === "JavaScript");
ok("a longer name that only starts like an active one is not a match (/JSON, /LaunchPad)", pdfActiveContent(pdf("<< /JSON 1 /LaunchPad 2 /Movies 3 >>")) === null);
ok("text in a page that merely says JavaScript, without the slash name, passes", pdfActiveContent(pdf("BT (We use JavaScript and Launch pads) Tj ET")) === null);
ok("a view into a Buffer (offset) is read from its own start", pdfActiveContent(Buffer.concat([Buffer.from("/JavaScript"), pdf("<< /Type /Page >>")]).subarray(11)) === null);
ok("an empty file passes (the size rule refuses it elsewhere)", pdfActiveContent(Buffer.alloc(0)) === null);

console.log(`pdfSafety selftest: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
