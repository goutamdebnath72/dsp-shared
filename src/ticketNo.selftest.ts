// src/ticketNo.selftest.ts
// Run: npm test      (or: npx tsx src/ticketNo.selftest.ts)
import { isTicketNo, ticketNoProblem, TICKET_NO_MESSAGE, TICKET_NO_LENGTH } from "./ticketNo";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ""}`); } };

ok("six digits are a ticket number, spaces around them do not matter", ["222222", " 222222 ", "000001"].every(isTicketNo));
ok("everything else is not: too short, too long, letters, spaces inside, nothing", ["", "9", "98880", "2222222", "22222a", "22 222", "D00089", null, undefined].every((t) => !isTicketNo(t)));
ok("a number with six digits counts too (it is turned into text first)", isTicketNo(222222));
ok("empty is not an error", ticketNoProblem("") === "" && ticketNoProblem("   ") === "");
ok("a proper ticket number is not an error", ticketNoProblem("222222") === "");
ok("anything else that is not a ticket number is an error at once", ["9", "98880", "2222222", "22222a", "abc123", "22 222"].every((t) => ticketNoProblem(t) === TICKET_NO_MESSAGE));
ok("the length is six", TICKET_NO_LENGTH === 6);
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
