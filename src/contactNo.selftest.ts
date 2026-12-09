// src/contactNo.selftest.ts
// Run: npm test      (or: npx tsx src/contactNo.selftest.ts)
import { CUG_PREFIX, isExecutiveTicket, isValidContactNumber } from "./contactNo";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ""}`); } };

ok("executives are the tickets starting with 4", isExecutiveTicket("400001") && !isExecutiveTicket("111111") && !isExecutiveTicket(null) && !isExecutiveTicket(undefined));
ok("an executive gives a CUG only (943479xxxx and the two exceptions)", ["9434791234", "9434778966", "9434776105"].every((v) => isValidContactNumber(v, true)) && !isValidContactNumber("42046", true) && !isValidContactNumber("9876543210", true));
ok("everybody else may give an executive CUG", isValidContactNumber("9434791234", false));
ok("everybody else may give a 5-digit PAX that starts with 4", isValidContactNumber("42046", false) && isValidContactNumber("40000", false));
ok("a PAX that does not start with 4, or is not five digits, is refused", ["12345", "32046", "52046", "4204", "420466", "4204a", "04204", ""].every((v) => !isValidContactNumber(v, false)));
ok("the CUG prefix is 943479", CUG_PREFIX === "943479");
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
