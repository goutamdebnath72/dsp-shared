// src/queryRows.selftest.ts
// Run: npm test      (or: npx tsx src/queryRows.selftest.ts)
import { rowsOf } from "./queryRows";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

ok("a SELECT's rows stay as they are", rowsOf([{ a: 1 }, { a: 2 }]).length === 2);
ok("an UPDATE ... RETURNING gives [rows, count]: the rows come out", rowsOf<{ ticket_no: string }>([[{ ticket_no: "335426" }], 1])[0]?.ticket_no === "335426");
ok("an UPDATE that hit nothing gives no rows", rowsOf([[], 0]).length === 0);
ok("two rows that are themselves arrays are not mistaken for [rows, count]", rowsOf([[1], [2]]).length === 2);
ok("nothing, null or text gives no rows", rowsOf(undefined).length === 0 && rowsOf(null).length === 0 && rowsOf("x").length === 0);

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
