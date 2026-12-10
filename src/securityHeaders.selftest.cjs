// src/securityHeaders.selftest.cjs
const assert = require("node:assert/strict");
const { contentSecurityPolicy, securityHeaders } = require("./securityHeaders.cjs");
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const by = (list, k) => (list.find((h) => h.key === k) || {}).value;

t("production: no unsafe-eval, no websockets, nothing outside the app, no framing, no plug-ins", () => {
  const csp = contentSecurityPolicy({ dev: false });
  assert.ok(!/unsafe-eval|ws:/.test(csp));
  for (const part of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "font-src 'self'", "img-src 'self' data: blob:"]) assert.ok(csp.includes(part), part);
  assert.ok(!/https?:|\*/.test(csp), "no outside address and no wildcard");
});
t("development adds only what hot reload needs", () => {
  const csp = contentSecurityPolicy({ dev: true });
  assert.ok(csp.includes("'unsafe-eval'") && csp.includes("connect-src 'self' ws: wss:"));
});
t("the full list carries the six headers; DENY frames nobody", () => {
  const l = securityHeaders({});
  assert.deepEqual(l.map((h) => h.key), ["Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Content-Security-Policy"]);
  assert.equal(by(l, "X-Frame-Options"), "DENY");
  assert.match(by(l, "Strict-Transport-Security"), /max-age=63072000/);
});
t("a route the app frames itself: SAMEORIGIN, 'self' ancestors, and csp:false leaves the policy to the route", () => {
  assert.match(by(securityHeaders({ frame: "SAMEORIGIN" }), "Content-Security-Policy"), /frame-ancestors 'self'/);
  const l = securityHeaders({ frame: "SAMEORIGIN", csp: false });
  assert.equal(by(l, "X-Frame-Options"), "SAMEORIGIN");
  assert.equal(by(l, "Content-Security-Policy"), undefined);
});
console.log(`securityHeaders selftest: ${n} passed`);
