// src/webpackFresh.selftest.cjs
const assert = require("node:assert/strict");
const { keepSharedFresh, managedPathsExcept, ignoredExcept } = require("./webpackFresh.cjs");
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok -", name); };

t("other packages stay managed (cached by version), on / and \\ paths", () => {
  const re = managedPathsExcept();
  assert.ok(re.test("/app/node_modules/react/index.js"));
  assert.ok(re.test("C:\\app\\node_modules\\next\\dist\\x.js"));
  assert.ok(re.test("/app/node_modules/dsp-shared-like/x.js"), "a package that only starts with the name is still managed");
});
t("dsp-shared is NOT managed, so a changed file is seen", () => {
  const re = managedPathsExcept();
  assert.ok(!re.test("/app/node_modules/dsp-shared/src/loginSettle.tsx"));
  assert.ok(!re.test("C:\\app\\node_modules\\dsp-shared\\src\\x.ts"));
});
t("keepSharedFresh changes only managedPaths and keeps the rest of the snapshot", () => {
  const config = { name: "x", snapshot: { immutablePaths: ["a"], managedPaths: [/old/] } };
  const out = keepSharedFresh(config);
  assert.equal(out, config);
  assert.equal(config.name, "x");
  assert.deepEqual(config.snapshot.immutablePaths, ["a"]);
  assert.equal(config.snapshot.managedPaths.length, 1);
  assert.ok(!config.snapshot.managedPaths[0].test("/n/node_modules/dsp-shared/src/a.ts"));
});
t("works when the config has no snapshot yet", () => { assert.equal(keepSharedFresh({}).snapshot.managedPaths.length, 1); });
t("more than one package can be named", () => {
  const re = managedPathsExcept(["dsp-shared", "other.pkg"]);
  assert.ok(!re.test("/n/node_modules/other.pkg/i.js"));
  assert.ok(re.test("/n/node_modules/otherXpkg/i.js"));
});
t("a dev server watches dsp-shared (and nothing else in node_modules); .git and .next stay ignored", () => {
  const re = ignoredExcept();
  assert.ok(!re.test("/app/node_modules/dsp-shared/src/UploadPill.tsx"));
  assert.ok(!re.test("C:\\app\\node_modules\\dsp-shared\\src\\x.ts"));
  assert.ok(re.test("/app/node_modules/react/index.js"));
  assert.ok(re.test("/app/node_modules/dsp-shared-like/x.js"));
  assert.ok(re.test("/app/.next/server/a.js"));
  assert.ok(re.test("/app/.git/HEAD"));
  assert.ok(!re.test("/app/src/app/page.tsx"));
});
t("only a development config gets the watch rule; a production build is left alone", () => {
  assert.ok(keepSharedFresh({ mode: "development", watchOptions: { aggregateTimeout: 5 } }).watchOptions.ignored instanceof RegExp);
  assert.equal(keepSharedFresh({ mode: "development", watchOptions: { aggregateTimeout: 5 } }).watchOptions.aggregateTimeout, 5);
  assert.equal(keepSharedFresh({ mode: "production" }).watchOptions, undefined);
});
console.log(`${n} passed`);
