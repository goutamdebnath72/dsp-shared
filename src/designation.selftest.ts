// src/designation.selftest.ts
// Run: npm test      (or: npx tsx src/designation.selftest.ts)
import { nameWithDesignation, officerDesignation } from "./designation";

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

if (fail) { console.log(`designation: ${fail} FAILED, ${pass} passed`); process.exit(1); }
console.log(`designation: all ${pass} passed`);
