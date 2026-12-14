// src/stepUp.selftest.ts
// Run: npx tsx src/stepUp.selftest.ts
// The step-up door's server rules: when a code is required, where it may go (and the developer's number, never in production), the pass (scope, person, time, and the withdrawal of an authority), the guard of other routes and the door's own route.
import { OTP_TTL_SEC, type OtpDeps, type OtpRow } from "./oneTimeCode";
import { sailDestination, fixedDestination, chooseDestination, choiceOf, cookieOf, developerDestination, guardStepUp, handleStepUp, isStrictSameOrigin, makePass, passCookie, passLeftSec, passValid, stepUpCookieName, stepUpKey, stepUpRequired, type StepUpRouteCtx, type StepUpScope } from "./stepUp";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };

const admin: StepUpScope = { name: "admin", opens: "the admin pages" };
const ims: StepUpScope = { name: "ims_access", opens: "the IMS access manager", ttlSec: 600 };
const SECRET = "s3cret-of-the-server";
const NOW = 1_800_000_000_000;
const dev = { NODE_ENV: "development", OTP_DEV_ALT_MOBILE: "+91 90000 00002" };
const prodEnv = { NODE_ENV: "production", OTP_DEV_ALT_MOBILE: "9000000002", STEP_UP_OTP: "off" };
const reg = { channel: "sms", to: "9000000001" } as const;

// ---- required ----
ok("a code is required by default and in production even if someone writes 'off'", stepUpRequired({}) && stepUpRequired(prodEnv) && stepUpRequired({ APP_PHASE: "Production", STEP_UP_OTP: "off" }));
ok("on a developer's machine it can be switched off (the new word or the older one)", !stepUpRequired({ STEP_UP_OTP: "off" }) && !stepUpRequired({ IMS_ACCESS_OTP: "OFF" }));

// ---- where it goes ----
ok("the developer's number exists only outside production, and only with ten digits", developerDestination(dev)?.to === "9000000002" && developerDestination(prodEnv) === null && developerDestination({ APP_PHASE: "production", OTP_DEV_ALT_MOBILE: "9000000002" }) === null && developerDestination({ OTP_DEV_ALT_MOBILE: "123" }) === null && developerDestination({}) === null);
ok("the choice is asked only when the developer's number exists; both numbers are masked", choiceOf(dev, reg).asked && choiceOf(dev, reg).developerMasked === "XXXXXX0002" && choiceOf(dev, reg).registeredMasked === "XXXXXX0001" && !choiceOf({}, reg).asked && !JSON.stringify(choiceOf(dev, reg)).includes("9000000002"));
ok("'developer' is honoured on a developer's machine, refused (nothing) in production; anything else means the number on record", chooseDestination(dev, reg, "developer")?.to === "9000000002" && chooseDestination(prodEnv, reg, "developer") === null && chooseDestination(dev, reg, "registered")?.to === "9000000001" && chooseDestination(dev, reg, "9111111111")?.to === "9000000001" && chooseDestination(dev, reg, undefined)?.to === "9000000001");

// ---- the pass ----
const p = makePass(SECRET, admin, "498301", NOW);
ok("a fresh pass is valid for its scope and ticket, for its lifetime (15 minutes by default, the scope's own when said)", passValid(SECRET, admin, "498301", p, NOW + 1000, 0) && passLeftSec(SECRET, admin, "498301", p, NOW, 0) === 900 && passLeftSec(SECRET, ims, "498301", makePass(SECRET, ims, "498301", NOW), NOW, 0) === 600);
ok("it ends on time", !passValid(SECRET, admin, "498301", p, NOW + 900_000, 0) && passValid(SECRET, admin, "498301", p, NOW + 899_000, 0));
ok("it is refused for another person, another scope, another secret, and when changed", !passValid(SECRET, admin, "499119", p, NOW, 0) && !passValid(SECRET, ims, "498301", p, NOW, 0) && !passValid("other", admin, "498301", p, NOW, 0) && !passValid(SECRET, admin, "498301", p.replace(/.$/, (c) => (c === "0" ? "1" : "0")), NOW, 0) && !passValid(SECRET, admin, "498301", p.replace(/^\d+/, String(NOW - 5)), NOW, 0));
ok("junk is refused: nothing, no dot, an empty secret, a pass from the future", !passValid(SECRET, admin, "498301", null, NOW, 0) && !passValid(SECRET, admin, "498301", "abc", NOW, 0) && !passValid("", admin, "498301", p, NOW, 0) && !passValid(SECRET, admin, "498301", makePass(SECRET, admin, "498301", NOW + 10 * 60_000), NOW, 0));
// withdrawal: the authority began at `since`; a pass issued before it is dead
const grantedAt = NOW + 5 * 60_000;
ok("WITHDRAWN AND GIVEN AGAIN LATER: a pass issued before the new authority began is refused; one issued after it is good", !passValid(SECRET, admin, "498301", p, NOW + 6 * 60_000, grantedAt) && passValid(SECRET, admin, "498301", makePass(SECRET, admin, "498301", grantedAt + 1000), grantedAt + 2000, grantedAt));
ok("each scope has its own cookie and key (a code for one place can never open another)", stepUpCookieName(admin) !== stepUpCookieName(ims) && stepUpKey(admin, "498301", 0) !== stepUpKey(ims, "498301", 0) && stepUpKey(admin, "498301", 0) !== stepUpKey(admin, "498301", grantedAt));
const c = passCookie(admin, p, true);
ok("the cookie is HttpOnly, SameSite=Strict, Secure on https, for /api, a lifetime; an empty one takes it away", /HttpOnly/.test(c) && /SameSite=Strict/.test(c) && /; Secure/.test(c) && /Path=\/api/.test(c) && /Max-Age=900/.test(c) && /Max-Age=0/.test(passCookie(admin, "", false)) && !/Secure/.test(passCookie(admin, "", false)));
ok("a cookie is read by name from the header", cookieOf(`a=1; ${stepUpCookieName(admin)}=${p}; b=2`, stepUpCookieName(admin)) === p && cookieOf("a=1", "zz") === null && cookieOf(null, "zz") === null);
ok("same origin is strict: no Origin header is refused", isStrictSameOrigin("http://localhost:3000", "localhost:3000") && !isStrictSameOrigin(null, "localhost:3000") && !isStrictSameOrigin("http://evil.example", "localhost:3000") && !isStrictSameOrigin("not a url", "x"));

// ---- the guard of another route ----
const g = (over: Record<string, unknown> = {}) => guardStepUp({ scope: admin, env: {}, ticket: "498301", since: 0, pass: p, secret: SECRET, now: NOW + 1000, secure: false, ...over } as never);
ok("the guard lets a person with a good pass in", g().ok);
const noPass = g({ pass: null });
ok("without the pass: 403 'otp_required', nothing else said", !noPass.ok && noPass.status === 403 && noPass.body.code === "otp_required");
const gone = g({ since: null });
ok("a person who is no longer authorised: 403 'not_authorised' and the cookie is taken away (even with a good pass)", !gone.ok && gone.body.code === "not_authorised" && /Max-Age=0/.test(gone.setCookie ?? ""));
ok("a pass from before the authority began is refused by the guard", !g({ since: NOW + 500 }).ok);
ok("a developer's machine with the code switched off lets the guard pass; production never", g({ pass: null, env: { STEP_UP_OTP: "off" } }).ok && !g({ pass: null, env: { NODE_ENV: "production", STEP_UP_OTP: "off" } }).ok);

// ---- the door's own route ----
function rig() {
  const rows = new Map<string, OtpRow>();
  const log: Array<[string, number]> = [];
  const sent: Array<{ to: string; text: string }> = [];
  const otp: OtpDeps = {
    now: () => NOW, digits: () => "654321", hash: (k, code) => `h(${k}|${code})`,
    store: {
      async get(k) { return rows.get(k) ?? null; },
      async put(k, r) { rows.set(k, r); log.push([k, r.sentAt]); },
      async setTries(k, n) { const r = rows.get(k); if (r) r.tries = n; },
      async clear(k) { rows.delete(k); },
      async sentInLastHour(k, now) { return log.filter(([kk, at]) => kk === k && at > now - 3_600_000).length; },
    },
    sender: { async send(d, text) { sent.push({ to: d.to, text }); } },
  };
  return { otp, rows, sent };
}
const ctx = (r: ReturnType<typeof rig>, over: Partial<StepUpRouteCtx> = {}): StepUpRouteCtx => ({ scope: ims, env: {}, ticket: "498301", since: 0, registered: reg, pass: null, secret: SECRET, now: NOW, otp: r.otp, secure: false, ...over });

{
  const r = rig();
  ok("unknown operation 400; not signed in 401", (await handleStepUp({ op: "x" }, ctx(r))).status === 400 && (await handleStepUp({ op: "status" }, ctx(r, { ticket: null }))).status === 401);
  const no = await handleStepUp({ op: "status" }, ctx(r, { since: null, pass: makePass(SECRET, ims, "498301", NOW) }));
  ok("a person not authorised cannot ask, send or verify; the old cookie is taken away", no.status === 403 && /Max-Age=0/.test(no.setCookie ?? "") && (await handleStepUp({ op: "send" }, ctx(r, { since: null }))).status === 403 && (await handleStepUp({ op: "verify", code: "654321" }, ctx(r, { since: null }))).status === 403 && r.sent.length === 0);
  const st = await handleStepUp({ op: "status" }, ctx(r));
  ok("status: required, not verified, the choice (not asked in production-like settings)", st.status === 200 && st.body.required === true && st.body.verified === false && (st.body.choice as { asked: boolean }).asked === false);
  const s = await handleStepUp({ op: "send" }, ctx(r));
  ok("send goes to the number on record, with the scope's own words, and says it masked", s.status === 200 && s.body.maskedTo === "XXXXXX0001" && r.sent[0].to === "9000000001" && /to open the IMS access manager/.test(r.sent[0].text) && r.sent[0].text.startsWith("654321"));
  ok("the code is kept under the scope's key (so it cannot open another scope)", r.rows.has(stepUpKey(ims, "498301", 0)) && !r.rows.has(stepUpKey(admin, "498301", 0)));
  const bad = await handleStepUp({ op: "verify", code: "111111" }, ctx(r));
  ok("a wrong code: 400, no cookie", bad.status === 400 && !bad.setCookie && /4 tries left/.test(String(bad.body.error)));
  ok("not six digits: 400", (await handleStepUp({ op: "verify", code: "12ab" }, ctx(r))).status === 400);
  const good = await handleStepUp({ op: "verify", code: "654321" }, ctx(r));
  ok("the right code gives the pass cookie (this scope, this person), 10 minutes for this scope", good.status === 200 && good.body.passMinutes === 10 && !!good.setCookie && good.setCookie.startsWith(stepUpCookieName(ims) + "="));
  const value = good.setCookie!.split(";")[0].slice(stepUpCookieName(ims).length + 1);
  const after = await handleStepUp({ op: "status" }, ctx(r, { pass: value, now: NOW + 1000 }));
  ok("status then says verified with the seconds left", after.body.verified === true && Number(after.body.passLeftSec) > 590);
  const reuse = await handleStepUp({ op: "verify", code: "654321" }, ctx(r));
  ok("a code works once", reuse.status === 400);
  const regrant = await handleStepUp({ op: "status" }, ctx(r, { pass: value, now: NOW + 2000, since: NOW + 1500 }));
  ok("after the authority was withdrawn and given again, the old pass shows as not verified", regrant.body.verified === false);
  const old = rig();
  await handleStepUp({ op: "send" }, ctx(old, { since: 0 }));
  const regr = await handleStepUp({ op: "verify", code: "654321" }, ctx(old, { since: NOW - 1 }));
  ok("a code asked for before the authority began cannot be used after it began again (another key)", regr.status === 400 && !regr.setCookie);
}
{
  const r = rig();
  const d = await handleStepUp({ op: "send", to: "developer" }, ctx(r, { env: dev }));
  ok("on a developer's machine 'developer' sends to the developer's number", d.status === 200 && r.sent[0].to === "9000000002" && d.body.maskedTo === "XXXXXX0002");
  const r2 = rig();
  const p2 = await handleStepUp({ op: "send", to: "developer" }, ctx(r2, { env: { NODE_ENV: "production", OTP_DEV_ALT_MOBILE: "9000000002" } }));
  ok("in production 'developer' sends NOTHING (it is not even a choice)", p2.status === 400 && r2.sent.length === 0);
  const none = await handleStepUp({ op: "send" }, ctx(rig(), { registered: null }));
  ok("a person with no number on record gets a plain refusal", none.status === 400);
  const off = await handleStepUp({ op: "status" }, ctx(rig(), { env: { STEP_UP_OTP: "off" } }));
  ok("switched off on a developer's machine: required false, verified true", off.body.required === false && off.body.verified === true);
  ok("no code service: 503", (await handleStepUp({ op: "send" }, ctx(rig(), { otp: null }))).status === 503);
  const lim = rig();
  await handleStepUp({ op: "send" }, ctx(lim));
  ok("a second code within a minute is refused (429)", (await handleStepUp({ op: "send" }, ctx(lim))).status === 429);
  ok("the lifetime of a code is five minutes", OTP_TTL_SEC === 300);
}

// the fixed e-mail (OTP_EMAIL_TO): every code to one address, in every environment, nothing asked, nothing chosen by the browser
{
  const fixedEnv = { ...dev, OTP_EMAIL_TO: "me@example.com" };
  const prodFixed = { ...prodEnv, OTP_EMAIL_TO: "me@example.com" };
  ok("the fixed e-mail is read only when it is shaped like an address", fixedDestination(fixedEnv)?.to === "me@example.com" && fixedDestination({ OTP_EMAIL_TO: "nope" }) === null && fixedDestination({}) === null);
  ok("with it, every code goes to that address, even in production, whatever the browser says and whoever the person is", [fixedEnv, prodFixed].every((e) => ["registered", "developer", "9111111111", undefined].every((w) => chooseDestination(e, reg, w)?.to === "me@example.com" && chooseDestination(e, null, w)?.to === "me@example.com")));
  ok("then nothing is asked, only the fixed address (masked) is told, and the person's own number is not named", !choiceOf(prodFixed, reg).asked && choiceOf(prodFixed, reg).fixedMasked === "m•••@example.com" && choiceOf(prodFixed, reg).registeredMasked === null && !JSON.stringify(choiceOf(prodFixed, reg)).includes("me@example.com"));
  // the choice between the person's own SAIL e-mail and the administrator's fixed e-mail (owner, 2026-12-14)
  const sail = sailDestination("Ram.Das@sail.in");
  ok("only a name@sail.in counts as a SAIL e-mail (any case); another domain, a look-alike, nothing or a bad shape does not", sail?.to === "Ram.Das@sail.in" && sail?.channel === "email" && sailDestination("a@gmail.com") === null && sailDestination("a@sail.in.evil.com") === null && sailDestination("a@notsail.in") === null && sailDestination(null) === null && sailDestination("sail.in") === null && sailDestination("A@SAIL.IN")?.to === "A@SAIL.IN");
  const ch = choiceOf(prodFixed, reg, sail);
  ok("with the fixed e-mail AND a SAIL e-mail the person is asked, both addresses masked, the SAIL one first in the screen's data", ch.asked && ch.sailMasked === "R•••@sail.in" && ch.fixedMasked === "m•••@example.com" && !JSON.stringify(ch).includes("Ram.Das") && !JSON.stringify(ch).includes("me@example.com") && ch.developerMasked === null);
  ok("with no SAIL e-mail on record nothing is asked: only the fixed address is told", !choiceOf(prodFixed, reg, null).asked && choiceOf(prodFixed, reg, null).sailMasked === null);
  ok("without a fixed e-mail a SAIL e-mail is never offered or used", choiceOf(prodEnv, reg, sail).sailMasked === null && !choiceOf(prodEnv, reg, sail).asked && chooseDestination(prodEnv, reg, "sail", sail)?.to === "9000000001");
  ok("'sail' sends to his own SAIL e-mail, in production too; 'fixed', nothing or anything else to the fixed address; 'sail' with none on record goes nowhere", [fixedEnv, prodFixed].every((e) => chooseDestination(e, reg, "sail", sail)?.to === "Ram.Das@sail.in" && chooseDestination(e, reg, "fixed", sail)?.to === "me@example.com" && chooseDestination(e, reg, undefined, sail)?.to === "me@example.com" && chooseDestination(e, reg, "developer", sail)?.to === "me@example.com" && chooseDestination(e, reg, "sail", null) === null));
  {
    const r1 = rig(), r2 = rig(), r3 = rig();
    const viaSail = await handleStepUp({ op: "send", to: "sail" }, ctx(r1, { env: prodFixed, sailEmail: sail }));
    const viaFixed = await handleStepUp({ op: "send", to: "fixed" }, ctx(r2, { env: prodFixed, sailEmail: sail }));
    const none = await handleStepUp({ op: "send", to: "sail" }, ctx(r3, { env: prodFixed, sailEmail: null }));
    ok("the route sends to the SAIL e-mail when asked, to the fixed one when asked, and says plainly when there is no SAIL e-mail", viaSail.status === 200 && viaSail.body.maskedTo === "R•••@sail.in" && viaFixed.body.maskedTo === "m•••@example.com" && none.status === 400 && /No SAIL e-mail/.test(String(none.body.error)) && r1.sent[0].to === "Ram.Das@sail.in" && r2.sent[0].to === "me@example.com" && r3.sent.length === 0);
    const st = await handleStepUp({ op: "status" }, ctx(rig(), { env: prodFixed, sailEmail: sail }));
    ok("the status tells the screen about the choice", (st.body.choice as { asked: boolean }).asked === true);
  }
  ok("without it nothing changes: production still has no choice and no fixed address", chooseDestination(prodEnv, reg, "developer") === null && choiceOf(prodEnv, reg).fixedMasked === null);
}

console.log(`stepUp selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
