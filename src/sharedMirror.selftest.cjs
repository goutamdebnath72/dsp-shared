// src/sharedMirror.selftest.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { mirrorInto } = require("./sharedMirror.cjs");
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok -", name); };

const root = fs.mkdtempSync(path.join(os.tmpdir(), "mirror-"));
const source = path.join(root, "shared"), target = path.join(root, "app", "node_modules", "dsp-shared");
fs.mkdirSync(path.join(source, "src", "sub"), { recursive: true });
fs.mkdirSync(target, { recursive: true });
fs.writeFileSync(path.join(source, "package.json"), '{"version":"9"}');
fs.writeFileSync(path.join(source, "src", "a.ts"), "export const a = 1;");
fs.writeFileSync(path.join(source, "src", "sub", "b.ts"), "export const b = 1;");
const read = (...p) => fs.readFileSync(path.join(target, ...p), "utf8");

t("the first mirror copies src (with its folders) and package.json", () => {
  const c = mirrorInto(target, source);
  assert.equal(c.length, 3);
  assert.equal(read("src", "a.ts"), "export const a = 1;");
  assert.equal(read("src", "sub", "b.ts"), "export const b = 1;");
  assert.equal(read("package.json"), '{"version":"9"}');
});
t("a second mirror with nothing changed copies nothing", () => { assert.deepEqual(mirrorInto(target, source), []); });
t("a saved file is copied, and only that one", () => {
  fs.writeFileSync(path.join(source, "src", "a.ts"), "export const a = 22;");
  const c = mirrorInto(target, source);
  assert.deepEqual(c, [path.join("src", "a.ts")]);
  assert.equal(read("src", "a.ts"), "export const a = 22;");
});
t("a new file is copied", () => {
  fs.writeFileSync(path.join(source, "src", "c.ts"), "x");
  assert.deepEqual(mirrorInto(target, source), [path.join("src", "c.ts")]);
});
t("a deleted file is deleted in the mirror too", () => {
  fs.rmSync(path.join(source, "src", "c.ts"));
  assert.equal(mirrorInto(target, source).length, 1);
  assert.ok(!fs.existsSync(path.join(target, "src", "c.ts")));
});
t("files of the app's node_modules/dsp-shared outside src and package.json are never touched", () => {
  fs.writeFileSync(path.join(target, "README.md"), "mine");
  mirrorInto(target, source);
  assert.equal(read("README.md"), "mine");
});
t("the source folder is never changed", () => { assert.equal(fs.readFileSync(path.join(source, "src", "a.ts"), "utf8"), "export const a = 22;"); });
fs.rmSync(root, { recursive: true, force: true });
console.log(`${n} passed`);
