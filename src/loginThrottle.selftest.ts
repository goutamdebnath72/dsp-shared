// src/loginThrottle.selftest.ts
// Run: npm test      (or: npx tsx src/loginThrottle.selftest.ts)
import { createLoginThrottle, makeLoginLocks, callerAddress, LOGIN_WINDOW_MS } from "./loginThrottle";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

const t = createLoginThrottle(makeLoginLocks());
ok("a fresh caller is not blocked", !t.blocked("123456", "1.1.1.1"));
for (let i = 0; i < 6; i++) t.fail("123456", "1.1.1.1");
ok("6 wrong tries of one ticket from one address block that pair", t.blocked("123456", "1.1.1.1"));
ok("the same ticket from another address is not blocked by the pair rule", !t.blocked("123456", "2.2.2.2"));
const u = createLoginThrottle(makeLoginLocks());
for (let i = 0; i < 5; i++) u.fail("777777", "3.3.3.3");
u.succeed("777777", "3.3.3.3");
for (let i = 0; i < 5; i++) u.fail("777777", "3.3.3.3");
ok("a correct password clears the pair count (5 + success + 5 is not 6 in a row)", !u.blocked("777777", "3.3.3.3"));
const u2 = createLoginThrottle(makeLoginLocks());
for (let i = 0; i < 6; i++) u2.fail("888888", "3.3.3.3");
ok("without the success in between, 6 in a row do block", u2.blocked("888888", "3.3.3.3"));
const v = createLoginThrottle(makeLoginLocks());
for (let i = 0; i < 30; i++) v.fail("t" + i, "9.9.9.9");
ok("30 wrong tries from one address block that address for every ticket", v.blocked("anyone", "9.9.9.9") && !v.blocked("anyone", "8.8.8.8"));
const w = createLoginThrottle(makeLoginLocks());
for (let i = 0; i < 40; i++) w.fail("555555", "10.0." + Math.floor(i / 250) + "." + i);
ok("40 wrong tries at one ticket from many addresses block that ticket everywhere", w.blocked("555555", "4.4.4.4") && !w.blocked("666666", "4.4.4.4"));
ok("the window is 15 minutes", LOGIN_WINDOW_MS === 900000);
ok("the caller's address: first of x-forwarded-for, else x-real-ip, else 'unknown'; an array header is read by its first value",
  callerAddress({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }) === "1.2.3.4" && callerAddress({ "x-real-ip": " 9.9.9.9 " }) === "9.9.9.9" && callerAddress({ "x-forwarded-for": ["7.7.7.7"] }) === "7.7.7.7" && callerAddress(undefined) === "unknown" && callerAddress({}) === "unknown");

console.log(`loginThrottle selftest: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
