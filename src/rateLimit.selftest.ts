// src/rateLimit.selftest.ts
// Run: npm test      (or: npx tsx src/rateLimit.selftest.ts)
import { createLimiter, createFailureLock, clientIp, retryHeaders } from "./rateLimit";
import { sameOrigin } from "./sameOrigin";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

const L = createLimiter({ max: 3, windowMs: 1000 });
ok("a limiter allows its maximum and then refuses with a wait time", L.take("k", 0).ok && L.take("k", 1).ok && L.take("k", 2).ok && !L.take("k", 3).ok && L.take("k", 3).retryAfterSec >= 1);
ok("a limiter allows again when the window has passed, and keys are separate", L.take("k", 1500).ok && L.take("other", 3).ok);
const F = createFailureLock({ max: 2, windowMs: 1000 });
F.fail("a", 0); F.fail("a", 1);
ok("a failure lock locks at its maximum and unlocks after the window", !F.blocked("a", 2).ok && F.blocked("a", 1500).ok);
F.fail("b", 0); F.reset("b");
ok("a reset clears a key", F.blocked("b", 1).ok);
ok("the client address is the first of x-forwarded-for, else x-real-ip, else 'unknown'",
  clientIp({ get: (n) => (n === "x-forwarded-for" ? "1.2.3.4, 5.6.7.8" : null) }) === "1.2.3.4" && clientIp({ get: (n) => (n === "x-real-ip" ? "9.9.9.9" : null) }) === "9.9.9.9" && clientIp({ get: () => null }) === "unknown");
ok("a 429 answer carries Retry-After and is never cached", retryHeaders({ ok: false, retryAfterSec: 7 })["Retry-After"] === "7" && retryHeaders({ ok: false, retryAfterSec: 7 })["Cache-Control"] === "no-store");
const big = createLimiter({ max: 1, windowMs: 1000 });
for (let i = 0; i < 6000; i++) big.take("k" + i, i);
ok("the key table stays bounded", big.size() <= 5000);
ok("a request from another site's origin is refused, the app's own origin and a request with no origin pass", !sameOrigin("https://evil.example", "app.example") && sameOrigin("https://app.example", "app.example") && sameOrigin(null, "app.example"));

console.log(`rateLimit selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
