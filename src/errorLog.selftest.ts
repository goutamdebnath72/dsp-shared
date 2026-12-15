// Run: npx tsx src/errorLog.selftest.ts
// The shared error log (errorLog.ts, errorLogClient.ts, errorLogRoute.ts). The masking and the ranking keep the intranet's own selftest (src/lib/errorLog/errorLog.selftest.ts in dsp-intranet), which now reads them from here.

import vm from "node:vm";
import { createHash } from "node:crypto";
import { fingerprintSource } from "./errorScrub";
import { cleanError, createServerErrorLog, describeArgs, errorLogEnabled, recordViaIntake, rowsOf, type RawError } from "./errorLog";
import { CLIENT_ERROR_SCRIPT, CLIENT_ERROR_URL, clientErrorScript } from "./errorLogClient";
import { createClientErrorsHandler } from "./errorLogRoute";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };

// ---- the group of an error ----
const stack = "Error: x\n    at handler (webpack-internal:///(rsc)/./src/app/api/x/route.ts:1:1)";
const old = createHash("sha1").update(fingerprintSource("server", "Cannot find row 1", stack)).digest("hex");
ok("the intranet's fingerprints are exactly what they were before the log was shared", cleanError({ source: "server", message: "Cannot find row 1", stack }).fingerprint === old && cleanError({ source: "server", message: "Cannot find row 1", stack }, "intranet").fingerprint === old);
ok("the same error in another app is another group", cleanError({ source: "server", message: "Cannot find row 1", stack }, "ess").fingerprint !== old && cleanError({ source: "server", message: "a" }, "ess").fingerprint !== cleanError({ source: "server", message: "a" }, "ims").fingerprint);
ok("the record is masked before it is kept", !/goutam@sail\.in|498301/.test(JSON.stringify(cleanError({ source: "server", message: "failed for goutam@sail.in 498301", page: "/x?q=1" }, "ims"))) && cleanError({ source: "browser", message: "m", page: "/x?q=1" }, "ims").facts.page === "/x");
ok("the log is on only in production, and off with ERROR_LOG=off", errorLogEnabled({ NODE_ENV: "production" }) && !errorLogEnabled({ NODE_ENV: "development" }) && !errorLogEnabled({ NODE_ENV: "production", ERROR_LOG: "OFF" }) && !errorLogEnabled({}));
ok("rows are read from the driver's two shapes", rowsOf([[{ id: 1 }], 1]).length === 1 && rowsOf([{ id: 1 }, { id: 2 }]).length === 2 && rowsOf(undefined).length === 0);

// ---- ESS and IMS write through the one function ----
{
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const q = async (sql: string, params: unknown[] = []) => { calls.push({ sql, params }); return []; };
  const done = await recordViaIntake(q, "ims", { source: "server", message: "connect ECONNREFUSED 10.0.0.1:5432", page: "/api/x" });
  ok("an error is recorded through error_intake.log_error and nothing else", done && calls.length === 1 && /^SELECT error_intake\.log_error\(/.test(calls[0].sql) && !/INSERT|UPDATE|DELETE/i.test(calls[0].sql) && calls[0].params[0] === "ims" && calls[0].params[2] === "server");
  ok("a pattern that is certain gives its rank at once (a database that cannot be reached is serious)", calls[0].params[7] === "serious" && typeof calls[0].params[8] === "string");
  calls.length = 0;
  await recordViaIntake(q, "ess", { source: "browser", message: "Cannot read properties of undefined (reading 'map')" });
  ok("an error no pattern knows is left unrated for the intranet's digest", calls[0].params[7] === null);
  const warned: string[] = []; const w = console.warn; console.warn = (...a: unknown[]) => { warned.push(a.join(" ")); };
  const failed = await recordViaIntake(async () => { throw new Error("function does not exist"); }, "ess", { source: "server", message: "x" });
  console.warn = w;
  ok("a write that fails is told (warn, not error) and never thrown", failed === false && warned.length === 1);
}

// ---- the server's hooks ----
{
  const got: RawError[] = [];
  const log = createServerErrorLog({ report: async (r) => { got.push(r); }, enabled: () => true });
  await log.onRequestError(new Error("boom"), { path: "/p" }, { routePath: "/api/x" });
  await log.onRequestError(Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/x" }), {}, {});
  await log.onRequestError(Object.assign(new Error("nf"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" }), {}, {});
  ok("a thrown error is recorded; Next's own redirect and not-found signals are not errors", got.length === 1 && got[0].message === "boom" && got[0].page === "/api/x" && got[0].source === "server");
  const d = describeArgs(["failed:", new Error("boom"), { a: 1 }]);
  ok("console.error's arguments become one message and a stack", /^failed: boom \{"a":1\}$/.test(d.message) && /Error: boom/.test(d.stack ?? ""));
  const off = createServerErrorLog({ report: async (r) => { got.push(r); }, enabled: () => false });
  await off.record({ source: "server", message: "x" });
  ok("switched off: nothing is recorded", got.length === 1);
  const burst: RawError[] = [];
  const many = createServerErrorLog({ report: async (r) => { burst.push(r); }, enabled: () => true });
  for (let i = 0; i < 50; i++) await many.record({ source: "server", message: `m${i}` });
  ok("30 records a minute from one server copy, whatever happens", burst.length === 30);
  const inner: RawError[] = [];
  const nested = createServerErrorLog({ report: async (r) => { inner.push(r); }, enabled: () => true, isBusy: () => true });
  const g = globalThis as unknown as { __dspErrorLogHook?: boolean };
  g.__dspErrorLogHook = false;
  const native = console.error; const seen: string[] = []; console.error = (...a: unknown[]) => { seen.push(a.join(" ")); };
  nested.install();
  console.error("hello");
  const wrapped = console.error;
  console.error = native; g.__dspErrorLogHook = false;
  ok("the original console.error runs, and an error raised while the log is writing is not recorded again", seen.includes("hello") && inner.length === 0 && wrapped !== native);
}

// ---- the browser script ----
function runScript(script: string, fetchImpl?: (u: string, i?: unknown) => Promise<{ status: number }>) {
  const posts: Array<{ url: string; body: { message: string; stack: string; page: string } }> = [];
  const heard: string[] = [];
  const listeners: Record<string, Array<(e: unknown) => void>> = {};
  const win: Record<string, unknown> = {
    addEventListener: (t: string, f: (e: unknown) => void) => { (listeners[t] ||= []).push(f); },
    location: { pathname: "/search", href: "https://x.in/search?q=goutam" },
    fetch: fetchImpl ?? (async () => ({ status: 200 })),
  };
  const nav = { sendBeacon: (url: string, blob: { text?: string; __t?: string }) => { posts.push({ url, body: JSON.parse((blob as { __t: string }).__t) }); return true; } };
  class FakeBlob { __t: string; constructor(parts: string[]) { this.__t = parts.join(""); } }
  const cons = { error: (...a: unknown[]) => { heard.push("error:" + a.join(" ")); }, warn: (...a: unknown[]) => { heard.push("warn:" + a.join(" ")); }, log: (...a: unknown[]) => { heard.push("log:" + a.join(" ")); } };
  const sb: Record<string, unknown> = { window: win, navigator: nav, Blob: FakeBlob, location: win.location, console: cons, URL, JSON, String, Array, Object, Promise };
  win.window = win; sb.fetch = win.fetch;
  vm.createContext(sb); vm.runInContext(script, sb);
  return { posts, heard, listeners, win, cons, sb };
}
{
  const r = runScript(CLIENT_ERROR_SCRIPT);
  r.listeners.error[0]({ message: "boom", error: { message: "boom", stack: "Error: boom\n    at a (x.js:1:1)" } });
  r.listeners.error[0]({ message: "boom", error: { message: "boom", stack: "Error: boom\n    at a (x.js:1:1)" } });
  r.listeners.error[0]({ target: { nodeName: "IMG" }, message: "pic" });
  r.listeners.unhandledrejection[0]({ reason: new Error("late") });
  ok("an uncaught error and a rejection are sent with the page path; a repeat and a failed picture are not", r.posts.length === 2 && r.posts[0].url === CLIENT_ERROR_URL && r.posts[0].body.page === "/search" && r.posts[0].body.message === "boom" && /^Unhandled promise rejection: late/.test(r.posts[1].body.message));
}
{
  const r = runScript(CLIENT_ERROR_SCRIPT);
  const cons = r.sb.console as { error: (...a: unknown[]) => void; warn: (...a: unknown[]) => void; log: (...a: unknown[]) => void; info?: unknown };
  cons.error("sign-in failed", { code: 5 });
  cons.warn("slow");
  cons.log("chatter");
  const e = new Error("inner"); cons.error("wrapped", e);
  ok("console.error and console.warn reach the log, console.log does not, and the page's own console still shows all three", r.posts.map((p) => p.body.message).join("|") === 'console.error: sign-in failed {"code":5}|console.warn: slow|console.error: wrapped inner' && r.heard.length === 4 && r.heard[2] === "log:chatter");
  ok("an error given to console.error sends its stack too", /Error: inner/.test(r.posts[2].body.stack));
}
{
  const answers: Record<string, () => Promise<{ status: number }>> = {
    "/api/ok": async () => ({ status: 200 }), "/api/refused": async () => ({ status: 403 }), "/api/missing": async () => ({ status: 404 }), "/api/broken": async () => ({ status: 500 }),
    "/api/down": async () => { throw new TypeError("Failed to fetch"); }, "/api/cancel": async () => { throw Object.assign(new Error("aborted"), { name: "AbortError" }); },
  };
  const r = runScript(CLIENT_ERROR_SCRIPT, async (u: string) => answers[new URL(u, "https://x.in").pathname]());
  const f = r.win.fetch as (u: string, i?: unknown) => Promise<unknown>;
  for (const p of ["/api/ok", "/api/refused", "/api/missing"]) await f(p);
  await f("/api/broken?q=goutam&ticket=498301", { method: "post" });
  await f("/api/down").catch(() => {});
  await f("/api/cancel").catch(() => {});
  await new Promise((res) => setTimeout(res, 10));
  ok("a call the server answered with 500 or more, or that got no answer, is sent as method and PATH only; a refusal (401/403/404), a success and a cancelled call are not", r.posts.map((p) => p.body.message).join("|") === "HTTP 500 POST /api/broken|Request failed: GET /api/down (Failed to fetch)", JSON.stringify(r.posts.map((p) => p.body.message)));
  ok("the page's own fetch still gets its own answer", (await f("/api/ok") as { status: number }).status === 200);
}
{
  const r = runScript(CLIENT_ERROR_SCRIPT);
  const cons = r.sb.console as { error: (...a: unknown[]) => void };
  for (let i = 0; i < 20; i++) cons.error("different " + i);
  ok("at most 8 different ones per page load", r.posts.length === 8);
  ok("another route name can be given", clientErrorScript("/api/e").includes('"/api/e"'));
}

// ---- the browser route ----
{
  const reports: RawError[] = [];
  const mk = (enabled = true) => createClientErrorsHandler({ report: async (x) => { reports.push(x); }, enabled: () => enabled });
  const req = (body: string, headers: Record<string, string> = { origin: "https://a.in", host: "a.in" }) => new Request("https://a.in/api/client-errors", { method: "POST", body, headers });
  const good = JSON.stringify({ message: "boom", stack: "s", page: "/x" });
  const a = await mk()(req(good));
  ok("a good report is recorded as a browser error and always answered with an empty 204", a.status === 204 && (await a.text()) === "" && reports.length === 1 && reports[0].source === "browser" && reports[0].message === "boom");
  const answers = [await mk(false)(req(good)), await mk()(req(good, { origin: "https://evil.in", host: "a.in" })), await mk()(req("x".repeat(9000))), await mk()(req("not json")), await mk()(req(JSON.stringify({ message: "  " })))];
  ok("switched off, another site, too big, bad JSON, empty message: the same empty answer and nothing recorded", answers.every((x) => x.status === 204) && reports.length === 1);
  const limited = mk();
  let kept = 0;
  for (let i = 0; i < 15; i++) { const before = reports.length; await limited(req(good, { origin: "https://a.in", host: "a.in", "x-forwarded-for": "1.2.3.4" })); kept += reports.length - before; }
  ok("10 reports a minute from one address", kept === 10);
}

console.log(`errorLog selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
