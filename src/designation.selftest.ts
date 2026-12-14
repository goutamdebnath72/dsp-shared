// src/designation.selftest.ts
// Run: npm test      (or: npx tsx src/designation.selftest.ts)
import { designationRank, nameWithDesignation, officerDesignation } from "./designation";

let pass = 0, fail = 0;
const is = (name: string, got: string | null, want: string | null) => { if (got === want) pass++; else { fail++; console.log(`FAIL ${name}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); } };

// the plant's short forms
is("GM", officerDesignation("General Manager"), "GM");
is("AGM", officerDesignation("Asst. General Manager"), "AGM");
is("DGM", officerDesignation("Dy. General Manager"), "DGM");
is("CGM", officerDesignation("Chief General Manager"), "CGM");
is("ED", officerDesignation("Executive Director"), "ED");
is("spaces and case", officerDesignation("  general   manager "), "GM");
is("Deputy Manager is Dy. Mgr, not DM", officerDesignation("Dy. Manager"), "Dy. Mgr");
is("Assistant Manager is Asst. Mgr, not AM", officerDesignation("Asst. Manager"), "Asst. Mgr");
is("Sr. Manager stays in full", officerDesignation("Sr. Manager"), "Sr. Manager");

// anything else as the table has it
is("other", officerDesignation("Medical Officer"), "Medical Officer");
is("other long", officerDesignation("Sr. Deputy Director"), "Sr. Deputy Director");

// not designations
for (const v of ["S-11", "s-4", "S 7", "S10", "", "  ", "N/A", "n/a", null, undefined]) is(`nothing for ${JSON.stringify(v)}`, officerDesignation(v), null);

// the name
is("name with designation", nameWithDesignation("RAKESH OJHA", "General Manager"), "RAKESH OJHA, GM");
is("name with Dy. Mgr", nameWithDesignation("DEBASISH MUKHERJEE", "Dy. Manager"), "DEBASISH MUKHERJEE, Dy. Mgr");
is("name with a grade", nameWithDesignation("RAVI KANT OJHA", "S-10"), "RAVI KANT OJHA");
is("name only", nameWithDesignation("SOMEONE", null), "SOMEONE");
is("no name", nameWithDesignation(null, "General Manager"), "");

// seniority
const order = ["Executive Director", "Chief General Manager", "General Manager", "Dy. General Manager", "Asst. General Manager", "Sr. Manager", "Manager", "Dy. Manager", "Asst. Manager", "Management Trainee", "S-11", "S-10", "S-5", "S-1"];
for (let i = 0; i + 1 < order.length; i++) is(`${order[i]} is above ${order[i + 1]}`, designationRank(order[i]) > designationRank(order[i + 1]) ? "yes" : "no", "yes");
is("spaces and case", designationRank("  dy.  MANAGER ") === designationRank("Dy. Manager") ? "yes" : "no", "yes");
is("S 7 and s-7 are the same grade", designationRank("S 7") === designationRank("s-7") ? "yes" : "no", "yes");
for (const v of ["", "N/A", null, undefined, "Medical Officer", "S-0x"]) is(`unknown ${JSON.stringify(v)} ranks 0`, String(designationRank(v)), "0");
is("a grade is below the lowest executive", designationRank("S-11") < designationRank("Management Trainee") ? "yes" : "no", "yes");

if (fail) { console.log(`designation: ${fail} FAILED, ${pass} passed`); process.exit(1); }
console.log(`designation: all ${pass} passed`);
