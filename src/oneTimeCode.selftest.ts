// src/oneTimeCode.selftest.ts
// Run: npx tsx src/oneTimeCode.selftest.ts
// The one-time code: where it goes (and how it is masked), the rules of sending and checking, and the senders.
import { resendEmailSender, routedSender, OTP_MAX_PER_HOUR, OTP_MAX_TRIES, OTP_RESEND_SEC, OTP_TTL_SEC, consoleSender, defaultOtpMessage, destinationFor, httpSmsSender, maskDestination, notConfiguredSender, sendOtp, senderFromEnv, verifyOtp, type OtpDeps, type OtpRow } from "./oneTimeCode";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };

ok("a mobile of ten digits or more is used (last ten), spaces and signs ignored", JSON.stringify(destinationFor({ mobile: "+91 98765-43210" })) === JSON.stringify({ channel: "sms", to: "9876543210" }));
ok("without a mobile the e-mail is used, and without either there is no destination", destinationFor({ mobile: "123", email: "a@sail.in" })?.channel === "email" && destinationFor({ mobile: "", email: "nope" }) === null);
ok("the mask shows only the last four digits, or the first letter and the domain", maskDestination({ channel: "sms", to: "9876543210" }) === "XXXXXX3210" && maskDestination({ channel: "email", to: "abc@sail.in" }) === "a•••@sail.in");

function rig(start = 1_000_000) {
  let t = start;
  const rows = new Map<string, OtpRow & { sentTo?: string }>();
  const log: Array<[string, number]> = [];
  const sent: string[] = [];
  let failSend = false;
  const d: OtpDeps = {
    now: () => t,
    digits: () => "123456",
    hash: (k, c) => `h(${k}|${c})`,
    store: {
      async get(k) { return rows.get(k) ?? null; },
      async put(k, r) { rows.set(k, r); log.push([k, r.sentAt]); },
      async setTries(k, n) { const r = rows.get(k); if (r) r.tries = n; },
      async clear(k) { rows.delete(k); },
      async sentInLastHour(k, now) { return log.filter(([kk, at]) => kk === k && at > now - 3_600_000).length; },
    },
    sender: { async send(_d, m) { if (failSend) throw new Error("down"); sent.push(m); } },
  };
  return { d, rows, sent, tick: (s: number) => { t += s * 1000; }, failNext: (v: boolean) => { failSend = v; } };
}
const dest = { channel: "sms", to: "9876543210" } as const;

{
  const r = rig();
  const a = await sendOtp(r.d, "k1", dest);
  ok("a code is sent, says where (masked) and how long it lives", a.ok && a.maskedTo === "XXXXXX3210" && a.expiresInSec === OTP_TTL_SEC && r.sent[0] === defaultOtpMessage("123456"));
  ok("the store holds a hash, never the code", [...r.rows.values()].every((x) => !x.codeHash.includes("123456") || x.codeHash === "h(k1|123456)") && !JSON.stringify([...r.rows.values()]).includes('"123456"'));
  const again = await sendOtp(r.d, "k1", dest);
  ok("another code within 60 seconds is refused with the seconds to wait", !again.ok && again.code === "too_soon" && (again.retryAfterSec ?? 0) <= OTP_RESEND_SEC);
  ok("the right code opens, once: the second time none is waiting", (await verifyOtp(r.d, "k1", "123456")).ok && !(await verifyOtp(r.d, "k1", "123456")).ok);
  ok("a code made under another key does not open this key", !(await verifyOtp(r.d, "k2", "123456")).ok);
}
{
  const r = rig();
  await sendOtp(r.d, "k", dest);
  let last: Awaited<ReturnType<typeof verifyOtp>> = { ok: true };
  for (let i = 0; i < OTP_MAX_TRIES; i++) last = await verifyOtp(r.d, "k", "000000");
  ok("five wrong codes end it (gone), and even the right code no longer works", !last.ok && last.gone === true && !(await verifyOtp(r.d, "k", "123456")).ok);
}
{
  const r = rig();
  await sendOtp(r.d, "k", dest);
  r.tick(OTP_TTL_SEC + 1);
  const x = await verifyOtp(r.d, "k", "123456");
  ok("an expired code is refused as gone", !x.ok && x.gone === true);
}
{
  const r = rig();
  let n = 0;
  for (let i = 0; i < OTP_MAX_PER_HOUR + 1; i++) { const s = await sendOtp(r.d, "k", dest); if (s.ok) n++; r.tick(OTP_RESEND_SEC + 1); }
  ok("at most three codes an hour", n === OTP_MAX_PER_HOUR);
}
{
  const r = rig();
  r.d.maxPerHour = 6;
  let n = 0;
  for (let i = 0; i < 8; i++) { const s = await sendOtp(r.d, "k", dest); if (s.ok) n++; r.tick(OTP_RESEND_SEC + 1); }
  ok("an app may raise the hourly limit (a developer's machine); left out it stays three", n === 6);
}
{
  const r = rig();
  r.failNext(true);
  const s = await sendOtp(r.d, "k", dest);
  ok("a failed sending leaves no live code behind", !s.ok && s.code === "not_sent" && r.rows.size === 0);
}

const seen: Array<{ url: string; headers: Record<string, string> }> = [];
const fake = (async (url: string, init: { headers: Record<string, string> }) => { seen.push({ url, headers: init.headers }); return { ok: true, status: 200 }; }) as unknown as typeof fetch;
await httpSmsSender("https://g.example/s?k=K&n={to}&t={message}", "X-Key: abc", fake).send({ channel: "sms", to: "9876543210" }, "Code 1 & 2");
ok("the gateway address gets the number and the text URL-encoded, and the key goes in the header", seen[0].url === "https://g.example/s?k=K&n=9876543210&t=Code%201%20%26%202" && seen[0].headers["X-Key"] === "abc");
let threw = false; try { await httpSmsSender("https://g.example/{to}{message}", undefined, fake).send({ channel: "email", to: "a@b.c" }, "x"); } catch { threw = true; }
ok("an e-mail destination is refused by the SMS gateway", threw);
ok("the sender: console only on a developer machine when asked, the web address when well formed, otherwise 'not set up'",
  senderFromEnv({ PASSWORD_OTP_DEV_ECHO: "true", NODE_ENV: "development" }) === consoleSender &&
  senderFromEnv({ PASSWORD_OTP_DEV_ECHO: "true", NODE_ENV: "production" }) === notConfiguredSender &&
  senderFromEnv({ OTP_SMS_URL: "http://insecure/{to}{message}" }) === notConfiguredSender &&
  senderFromEnv({ OTP_SMS_URL: "https://ok.example/{to}/{message}" }) !== notConfiguredSender);

// e-mail through Resend, to the one fixed address only
const mails: Array<{ url: string; init: { method: string; headers: Record<string, string>; body: string } }> = [];
const fakeMail = (async (url: string, init: { method: string; headers: Record<string, string>; body: string }) => { mails.push({ url, init }); return { ok: true, status: 200 }; }) as unknown as typeof fetch;
await resendEmailSender("KEY", "DSP <onboarding@resend.dev>", "me@example.com", fakeMail).send({ channel: "email", to: "Me@Example.com" }, "123456 is your code");
const sentBody = JSON.parse(mails[0].init.body);
ok("the e-mail goes to Resend as one POST with the key in the header and the text in the body", mails[0].url === "https://api.resend.com/emails" && mails[0].init.method === "POST" && mails[0].init.headers.Authorization === "Bearer KEY" && sentBody.to[0] === "Me@Example.com" && /123456/.test(sentBody.text) && !JSON.stringify(sentBody).includes("KEY"));
let other = false; try { await resendEmailSender("KEY", "x", "me@example.com", fakeMail).send({ channel: "email", to: "boss@sail.in" }, "x"); } catch { other = true; }
let phone = false; try { await resendEmailSender("KEY", "x", "me@example.com", fakeMail).send({ channel: "sms", to: "9876543210" }, "x"); } catch { phone = true; }
ok("it refuses every other address, and a phone number; nothing more was sent", other && phone && mails.length === 1);
let down = false; try { await resendEmailSender("KEY", "x", "me@example.com", (async () => ({ ok: false, status: 403 })) as unknown as typeof fetch).send({ channel: "email", to: "me@example.com" }, "x"); } catch { down = true; }
ok("a refusal from the e-mail service is a failed send", down);
// ... and, when told the one domain (SAIL's), to an address of that domain only: the signed-in person's own box
mails.length = 0;
await resendEmailSender("KEY", "x", "me@example.com", fakeMail, "sail.in").send({ channel: "email", to: "Ram.Das@SAIL.in" }, "123456 is your code");
let lookalike = 0;
for (const to of ["a@sail.in.evil.com", "a@notsail.in", "a@gmail.com"]) { try { await resendEmailSender("KEY", "x", "me@example.com", fakeMail, "sail.in").send({ channel: "email", to }, "x"); } catch { lookalike++; } }
ok("told the domain sail.in it mails that domain and the fixed address, and nothing that only looks like it", mails.length === 1 && JSON.parse(mails[0].init.body).to[0] === "Ram.Das@SAIL.in" && lookalike === 3);
ok("the sender built from the environment carries that domain", await (async () => { const cap: string[] = []; const orig = globalThis.fetch; globalThis.fetch = (async (_u: string, i: { body: string }) => { cap.push(JSON.parse(i.body).to[0]); return { ok: true, status: 200 }; }) as unknown as typeof fetch; try { await senderFromEnv({ OTP_EMAIL_RESEND_KEY: "K", OTP_EMAIL_TO: "me@example.com" }).send({ channel: "email", to: "x@sail.in" }, "c"); } finally { globalThis.fetch = orig; } return cap[0] === "x@sail.in"; })());
const via: string[] = [];
const routed = routedSender({ send: async () => { via.push("rest"); } }, { send: async () => { via.push("mail"); } });
await routed.send({ channel: "sms", to: "9876543210" }, "x"); await routed.send({ channel: "email", to: "a@b.co" }, "x");
ok("the routed sender sends by channel", via.join() === "rest,mail");
const mailEnv = { OTP_EMAIL_RESEND_KEY: "K", OTP_EMAIL_TO: "me@example.com" };
ok("with a key and a fixed address the sender is the routed one; either one missing (or a badly shaped address) leaves the old choice", senderFromEnv({ ...mailEnv, NODE_ENV: "production" }) !== notConfiguredSender && senderFromEnv({ OTP_EMAIL_TO: "me@example.com" }) === notConfiguredSender && senderFromEnv({ OTP_EMAIL_RESEND_KEY: "K" }) === notConfiguredSender && senderFromEnv({ OTP_EMAIL_RESEND_KEY: "K", OTP_EMAIL_TO: "not-an-address" }) === notConfiguredSender);

console.log(`oneTimeCode selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
