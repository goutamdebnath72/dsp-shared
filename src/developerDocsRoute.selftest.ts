// src/developerDocsRoute.selftest.ts
// Run: npm test      (or: npx tsx src/developerDocsRoute.selftest.ts)
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createDeveloperDocsRoute } from "./developerDocsRoute";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };

(async () => {
  const startDir = process.cwd();
  const dir = mkdtempSync(path.join(tmpdir(), "devdocs-"));
  mkdirSync(path.join(dir, "developer-docs", "data"), { recursive: true });
  writeFileSync(path.join(dir, "developer-docs", "index.html"), "<h1>ref</h1>");
  writeFileSync(path.join(dir, "developer-docs", "data", "index.json"), "{}");
  writeFileSync(path.join(dir, "developer-docs", "secret.map"), "map");
  writeFileSync(path.join(dir, "outside.html"), "outside");
  process.chdir(dir);

  let signed = true;
  const GET = createDeveloperDocsRoute({ signedIn: async () => signed, brand: { badge: "APP", from: "#111", to: "#222", ink: "#fff", backText: "Back to the app", signInTo: "the app" } });
  const get = (parts?: string[]) => GET(new Request("http://x/developers" + (parts ? "/" + parts.join("/") : "")), { params: Promise.resolve({ path: parts }) });

  signed = false;
  const r401 = await get(["index.html"]);
  ok("a signed-out request gets 401 and no file", r401.status === 401 && !(await r401.text()).includes("<h1>ref</h1>"));
  signed = true;
  const r = await get();
  ok("/developers goes to /developers/index.html so its relative files load", r.status === 308 && /\/developers\/index\.html$/.test(r.headers.get("location") ?? ""));
  const page = await get(["index.html"]);
  ok("a signed-in request is served the page, kept away from search engines and not shared", page.status === 200 && (await page.text()) === "<h1>ref</h1>" && /noindex/.test(page.headers.get("x-robots-tag") ?? "") && /private/.test(page.headers.get("cache-control") ?? ""));
  ok("a file in a sub-folder is served with its own type", (await get(["data", "index.json"])).headers.get("content-type")?.startsWith("application/json") === true);
  ok("a path cannot leave the folder", (await get(["..", "outside.html"])).status === 404 && (await get(["data", "..", "..", "outside.html"])).status === 404);
  ok("only known file types are served (a .map is not)", (await get(["secret.map"])).status === 404);
  ok("a file that is not built yet gives the helpful notice, not a crash", (await get(["missing.html"])).status === 404);
  process.env.DEV_DOCS_ACCESS = "off";
  ok("DEV_DOCS_ACCESS=off switches it off altogether (404), even for a signed-in person", (await get(["index.html"])).status === 404);
  delete process.env.DEV_DOCS_ACCESS;
  const missing = await get(["missing.html"]);
  ok("the not-built notice carries the brand", /Back to the app/.test(await missing.text()));

  process.chdir(startDir);
  console.log(`developerDocsRoute selftest: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
