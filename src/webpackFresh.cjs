// src/webpackFresh.cjs
//
// MAKES WEBPACK RE-READ dsp-shared ON EVERY BUILD. Next treats everything under node_modules as unchangeable while the package's version number stays the same ("managed paths"), and so keeps the compile it cached earlier.
// dsp-shared is TypeScript SOURCE that the apps compile themselves, and it keeps the version 1.0.x across many commits, so a build that had a cache (Vercel keeps one between deployments, and so does a dev server's .next) went on serving the OLD
// shared code after the lock file had moved: on 7 Dec 2026 the live IMS kept the first, up-and-down sign-in shake while the live ESS had the sideways one. With dsp-shared taken out of the managed paths webpack checks its files like the app's own.
//
// In each app's next.config, inside `webpack: (config) => { ... }`:
//     const { keepSharedFresh } = require("dsp-shared/webpackFresh");      // a .mjs config:  import webpackFresh from "dsp-shared/webpackFresh";  const { keepSharedFresh } = webpackFresh;
//     keepSharedFresh(config);
// It changes `config.snapshot.managedPaths` and, in a dev server only, `config.watchOptions.ignored` (below), nothing else, and returns the same config.
//
// SECOND JOB (my request, 2026-12-29: see a shared change in the dev server without commit and push): Next tells the dev server's file watcher to ignore EVERY node_modules folder, so a changed file of dsp-shared was never noticed until a restart.
// The dev server now watches node_modules/dsp-shared too. sharedMirror.cjs keeps that folder a mirror of the working copy of dsp-shared, so every save there reaches the browser by hot reload.

const SHARED = ["dsp-shared"];

/** The regular expression Next uses for managed paths ("everything in node_modules"), with the named packages left out. */
function managedPathsExcept(names = SHARED) {
  const skip = names.map((n) => n.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|");
  return new RegExp(`^(.+?[\\\\/]node_modules[\\\\/])(?!(?:${skip})[\\\\/])`);
}

/** What the dev server's watcher ignores: .git, .next, and every node_modules EXCEPT the named packages (Next's own rule ignores all node_modules). */
function ignoredExcept(names = SHARED) {
  const keep = names.map((n) => n.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|");
  return new RegExp(`[\\\\/](?:\\.git|\\.next)(?:[\\\\/]|$)|[\\\\/]node_modules[\\\\/](?!(?:${keep})(?:[\\\\/]|$))`);
}

function keepSharedFresh(config, names = SHARED) {
  config.snapshot = { ...config.snapshot, managedPaths: [managedPathsExcept(names)] };
  // only a dev server watches; a production build has nothing to watch, so it is left exactly as it was
  if (config.mode === "development") config.watchOptions = { ...config.watchOptions, ignored: ignoredExcept(names) };
  return config;
}

module.exports = { keepSharedFresh, managedPathsExcept, ignoredExcept };
