// src/webpackFresh.cjs
//
// MAKES WEBPACK RE-READ dsp-shared ON EVERY BUILD. Next treats everything under node_modules as unchangeable while the package's version number stays the same ("managed paths"), and so keeps the compile it cached earlier.
// dsp-shared is TypeScript SOURCE that the apps compile themselves, and it keeps the version 1.0.x across many commits, so a build that had a cache (Vercel keeps one between deployments, and so does a dev server's .next) went on serving the OLD
// shared code after the lock file had moved: on 7 Dec 2026 the live IMS kept the first, up-and-down sign-in shake while the live ESS had the sideways one. With dsp-shared taken out of the managed paths webpack checks its files like the app's own.
//
// In each app's next.config, inside `webpack: (config) => { ... }`:
//     const { keepSharedFresh } = require("dsp-shared/webpackFresh");      // a .mjs config:  import webpackFresh from "dsp-shared/webpackFresh";  const { keepSharedFresh } = webpackFresh;
//     keepSharedFresh(config);
// It changes only `config.snapshot.managedPaths`, nothing else, and returns the same config.

const SHARED = ["dsp-shared"];

/** The regular expression Next uses for managed paths ("everything in node_modules"), with the named packages left out. */
function managedPathsExcept(names = SHARED) {
  const skip = names.map((n) => n.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|");
  return new RegExp(`^(.+?[\\\\/]node_modules[\\\\/])(?!(?:${skip})[\\\\/])`);
}

function keepSharedFresh(config, names = SHARED) {
  config.snapshot = { ...config.snapshot, managedPaths: [managedPathsExcept(names)] };
  return config;
}

module.exports = { keepSharedFresh, managedPathsExcept };
