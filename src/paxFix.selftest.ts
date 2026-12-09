// src/paxFix.selftest.ts
// Run: npm test      (or: npx tsx src/paxFix.selftest.ts)
import { MANAGE_PAX_QUESTION, intranetAskLink, paxFixQuestion, readAskedQuestion, readAskedTicket, readAskedClick, withClickMark, INTRANET_WINDOW_NAME } from "./paxFix";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ""}`); } };

ok("a place the directory lacks is an add, with the number, the department and the place", paxFixQuestion({ kind: "new-place", departmentName: "Stores", location: "Main Gate", paxNo: "42046" }) === "add pax 42046 for Stores at Main Gate");
ok("an add without a place leaves the place out", paxFixQuestion({ kind: "new-place", departmentName: "Stores", location: "", paxNo: "42046" }) === "add pax 42046 for Stores");
ok("an add without a department is only the number", paxFixQuestion({ kind: "new-place", departmentName: "", location: "Main Gate", paxNo: "42046" }) === "add pax 42046");
ok("other numbers at the place: change, searched for the first number the directory holds there", paxFixQuestion({ kind: "different-number", departmentName: "Stores", location: "Main Gate", paxNo: "42046", directoryNumbers: ["40926", "40927"] }) === "change pax 40926");
ok("with no number to search for, the department is searched", paxFixQuestion({ kind: "different-number", departmentName: "Stores", location: "Main Gate", paxNo: "42046" }) === "change pax for Stores");
ok("with nothing to search for, the editor simply opens", paxFixQuestion({ kind: "different-number", departmentName: "", location: "", paxNo: "42046" }) === MANAGE_PAX_QUESTION);
ok("a number listed elsewhere: change, searched for the number", paxFixQuestion({ kind: "number-elsewhere", departmentName: "Stores", location: "X", paxNo: "42046" }) === "change pax 42046");
ok("spaces are tidied", paxFixQuestion({ kind: "new-place", departmentName: "  Stores  ", location: " Main   Gate ", paxNo: "42046" }) === "add pax 42046 for Stores at Main Gate");

const link = intranetAskLink("https://intranet.example/", "add pax 42046 for Stores at Main Gate");
ok("the link is the origin, a slash, and the question in the address", link === "https://intranet.example/?ask=add%20pax%2042046%20for%20Stores%20at%20Main%20Gate", link);
ok("the intranet reads back exactly what IMS wrote", readAskedQuestion(new URL(link).search) === "add pax 42046 for Stores at Main Gate");
ok("the link may say who is asking, and the intranet reads it back", readAskedTicket(new URL(intranetAskLink("http://localhost:3000", "manage pax directory", "498301")).search) === "498301");
ok("with no ticket given, the link has none", !intranetAskLink("http://localhost:3000", "manage pax directory").includes("who=") && readAskedTicket("?ask=manage") === null);
ok("a ticket that is not a plain ID is not carried and not read", !intranetAskLink("http://localhost:3000", "manage pax directory", "12 34&x=1").includes("who=") && readAskedTicket("?who=12%2034") === null && readAskedTicket("?who=<b>") === null);
ok("a click mark is added to the link and read back; an odd one is not carried", readAskedClick(new URL(withClickMark(intranetAskLink("http://localhost:3000", "manage pax directory", "498301"), "k3x9a")).search) === "k3x9a" && withClickMark("http://x/?ask=abc", "a b&c") === "http://x/?ask=abc" && readAskedClick("?ask=abc") === "");
ok("the window name is a plain word", /^[a-z-]+$/.test(INTRANET_WINDOW_NAME));
ok("an address with no question gives none", readAskedQuestion("") === null && readAskedQuestion("?x=1") === null);
ok("a question too short or too long is refused", readAskedQuestion("?ask=ab") === null && readAskedQuestion(`?ask=${"a".repeat(201)}`) === null);
ok("an ampersand in a place name survives the round trip", readAskedQuestion(new URL(intranetAskLink("http://localhost:3000", "add pax 42046 for Stores at R&D Lab")).search) === "add pax 42046 for Stores at R&D Lab");
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
