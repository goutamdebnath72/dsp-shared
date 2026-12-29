// src/sharedMirror.cjs   (dsp-shared: the ONE tool that shows a change of the shared code in the running dev servers at once, with no commit and no push)
//
// my request, 2026-12-29: "each modification should not need to commit and push before it is visible in the dev server".
// How: the three apps read the shared code from their own node_modules/dsp-shared (a copy that npm made from GitHub). This tool keeps that copy a MIRROR of the working folder next to the apps (../dsp-shared/src and package.json): every file I save
// there is copied into the node_modules/dsp-shared of each app, within a moment. The dev server then hot-reloads it like any file of the app (webpackFresh.cjs makes webpack watch that folder, which Next ignores by default).
// Nothing goes to git: node_modules is in every app's .gitignore, and a push or a Vercel build never sees the mirror (Vercel installs dsp-shared from GitHub). So there is NO switch to turn back before a push. The one thing to remember before the apps go live:
// dsp-shared itself must be committed and pushed and the apps' lock updated (npm run shared:update); `node sharedMirror.cjs --status` says in plain words whether that is done.
//
// Use (from anywhere; the folders are found next to dsp-shared, or named on the line):
//   node /Users/apple/projects/dsp-shared/src/sharedMirror.cjs --watch             mirror now, then keep mirroring while I edit (what dev:site starts)
//   node /Users/apple/projects/dsp-shared/src/sharedMirror.cjs --once              mirror now, once
//   node /Users/apple/projects/dsp-shared/src/sharedMirror.cjs --status            what still has to be pushed before the live apps get this shared code
//   add the app folders after the option to mirror into those only (default: ../dsp-intranet ../dsp-ess ../ims-revamp, those that exist)
// An app's own `npm update dsp-shared` brings the pushed version back into its node_modules; the next --once / --watch puts the working copy over it again.

const fs = require("node:fs");
const path = require("node:path");
const cp = require("node:child_process");

const SHARED_DIR = path.resolve(__dirname, "..");
const APP_NAMES = ["dsp-intranet", "dsp-ess", "ims-revamp"];
/** What is mirrored: the whole src folder and package.json (it holds the `exports`, a new shared file needs its line). */
const PARTS = ["src", "package.json"];

/** The folders of the apps: those named, else the three next to dsp-shared that have a dsp-shared in their node_modules. */
function appDirs(named = []) {
  const list = named.length ? named.map((d) => path.resolve(d)) : APP_NAMES.map((n) => path.join(SHARED_DIR, "..", n));
  return list.filter((d) => fs.existsSync(path.join(d, "node_modules", "dsp-shared")));
}

/** The copy keeps the time of the original; a file system may round it by a millisecond, which is no difference. */
const sameTime = (a, b) => Math.abs(a - b) < 2;

/** Every file below `dir` as a Map: path relative to `base` -> { size, mtimeMs }. */
function listFiles(dir, base = dir, out = new Map()) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) listFiles(full, base, out);
    else if (e.isFile()) { const s = fs.statSync(full); out.set(path.relative(base, full), { size: s.size, mtimeMs: s.mtimeMs }); }
  }
  return out;
}

/** Make `target` (an app's node_modules/dsp-shared) the same as the working folder: copy what is new or different, delete what is gone. Returns the names that changed. */
function mirrorInto(target, source = SHARED_DIR) {
  const changed = [];
  for (const part of PARTS) {
    const from = path.join(source, part), to = path.join(target, part);
    if (!fs.existsSync(from)) continue;
    if (fs.statSync(from).isFile()) {
      const a = fs.statSync(from), b = fs.existsSync(to) ? fs.statSync(to) : null;
      if (!b || a.size !== b.size || !sameTime(a.mtimeMs, b.mtimeMs)) { fs.copyFileSync(from, to); fs.utimesSync(to, a.atime, a.mtime); changed.push(part); }
      continue;
    }
    const src = listFiles(from), dst = listFiles(to);
    for (const [rel, s] of src) {
      const d = dst.get(rel);
      if (d && d.size === s.size && sameTime(d.mtimeMs, s.mtimeMs)) continue;
      fs.mkdirSync(path.dirname(path.join(to, rel)), { recursive: true });
      fs.copyFileSync(path.join(from, rel), path.join(to, rel));
      const st = fs.statSync(path.join(from, rel));
      fs.utimesSync(path.join(to, rel), st.atime, st.mtime);
      changed.push(path.join(part, rel));
    }
    for (const rel of dst.keys()) if (!src.has(rel)) { fs.rmSync(path.join(to, rel), { force: true }); changed.push(`${path.join(part, rel)} (removed)`); }
  }
  return changed;
}

function mirrorAll(apps) {
  const done = [];
  for (const app of apps) {
    const changed = mirrorInto(path.join(app, "node_modules", "dsp-shared"));
    if (changed.length) done.push({ app: path.basename(app), changed });
  }
  return done;
}

function say(done) {
  for (const { app, changed } of done) console.log(`[mirror] ${app}: ${changed.length} file(s) ${changed.length <= 3 ? changed.join(", ") : changed.slice(0, 3).join(", ") + " ..."}`);
}

/** Keep mirroring while files of the working folder are saved. Returns a function that stops it. */
function watchAndMirror(apps) {
  let timer = null;
  const run = () => { timer = null; try { say(mirrorAll(apps)); } catch (e) { console.warn(`[mirror] ${e.message}`); } };
  const again = () => { if (!timer) timer = setTimeout(run, 60); };
  const watchers = [fs.watch(path.join(SHARED_DIR, "src"), { recursive: true }, again), fs.watch(path.join(SHARED_DIR, "package.json"), again)];
  return () => { watchers.forEach((w) => w.close()); if (timer) clearTimeout(timer); };
}

/** Plain-words state: is everything of dsp-shared pushed, and do the apps' locks point at it? Returns lines. */
function status() {
  const git = (args, cwd = SHARED_DIR) => { try { return cp.execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
  const lines = [];
  const dirty = git(["status", "--porcelain"]).split("\n").filter(Boolean);
  const ahead = Number(git(["rev-list", "--count", "@{u}..HEAD"]) || 0);
  const head = git(["rev-parse", "HEAD"]);
  lines.push(dirty.length ? `dsp-shared: ${dirty.length} changed file(s) are NOT committed yet.` : "dsp-shared: everything is committed.");
  lines.push(ahead ? `dsp-shared: ${ahead} commit(s) are NOT pushed yet.` : "dsp-shared: everything is pushed.");
  for (const app of APP_NAMES.map((n) => path.join(SHARED_DIR, "..", n)).filter((d) => fs.existsSync(path.join(d, "package-lock.json")))) {
    const lock = fs.readFileSync(path.join(app, "package-lock.json"), "utf8");
    const sha = (lock.match(/dsp-shared\.git#([0-9a-f]{40})/) || [])[1] || "";
    lines.push(sha === head ? `${path.basename(app)}: its lock holds the latest dsp-shared commit.` : `${path.basename(app)}: its lock holds an OLDER dsp-shared commit (run: npm run shared:update there, after dsp-shared is pushed).`);
  }
  const ready = !dirty.length && !ahead;
  lines.push(ready ? "Ready: the live apps get the same shared code that the dev servers show." : "Not ready: the dev servers show the working copy, the live apps will get the pushed one.");
  return lines;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const mode = args.find((a) => a.startsWith("--")) || "--once";
  const named = args.filter((a) => !a.startsWith("--"));
  if (mode === "--status") { console.log(status().join("\n")); process.exit(0); }
  const apps = appDirs(named);
  if (!apps.length) { console.error("[mirror] no app with node_modules/dsp-shared found."); process.exit(1); }
  const first = mirrorAll(apps);
  say(first);
  console.log(`[mirror] ${apps.map((a) => path.basename(a)).join(", ")} now show the working copy of dsp-shared${first.length ? "" : " (already the same)"}.`);
  if (mode === "--watch") {
    const stop = watchAndMirror(apps);
    for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { stop(); process.exit(0); });
    console.log("[mirror] watching ../dsp-shared; every save is copied. Ctrl-C stops it.");
  }
}

module.exports = { appDirs, listFiles, mirrorInto, mirrorAll, watchAndMirror, status };
