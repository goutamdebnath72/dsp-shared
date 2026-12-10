// src/dbResilience.selftest.ts
// Run: npm test      (or: npx tsx src/dbResilience.selftest.ts)
import { isTransientDbError, withDbRetry, retireDataSource } from "./dbResilience";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

async function main() {
  ok("a dropped connection is transient", isTransientDbError(new Error("Connection terminated unexpectedly")));
  ok("a pool replaced mid-request is transient", isTransientDbError(new Error("Cannot use a pool after calling end on the pool")));
  ok("a constraint violation is not transient", !isTransientDbError(new Error("duplicate key value violates unique constraint")));
  ok("a bare string is read too", isTransientDbError("ECONNRESET"));

  let calls = 0;
  const r = await withDbRetry(async () => { calls++; if (calls === 1) throw new Error("connection terminated"); return "fine"; }, 2, 1);
  ok("a transient failure is retried once and then succeeds", r === "fine" && calls === 2);

  calls = 0;
  let thrown = "";
  try { await withDbRetry(async () => { calls++; throw new Error("syntax error at or near"); }, 3, 1); } catch (e) { thrown = (e as Error).message; }
  ok("a non-transient error is thrown at once, never retried", calls === 1 && /syntax error/.test(thrown));

  calls = 0;
  try { await withDbRetry(async () => { calls++; throw new Error("connection terminated"); }, 3, 1); } catch { /* expected */ }
  ok("retries stop at the attempt limit", calls === 3);

  let destroyed = false;
  retireDataSource({ isInitialized: true, destroy: async () => { destroyed = true; } }, 5);
  ok("a retired pool is not closed at once", destroyed === false);
  await new Promise((r2) => setTimeout(r2, 40));
  ok("a retired pool is closed after the drain time", destroyed === true);

  console.log(`dbResilience selftest: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
void main();
