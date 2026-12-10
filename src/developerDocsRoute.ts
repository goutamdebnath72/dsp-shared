// src/developerDocsRoute.ts   (dsp-shared: ESS and the Intranet kept two copies of this route)
//
// The ONE server half of the developer reference: GET /developers and /developers/<file> serve everything under developer-docs/ (built by each app's scripts/docs/build-api-docs.mjs, `npm run docs:api`), shown only to a signed-in person.
// The reference lists every route, table and module of the application and the way each is guarded, so it is never left in /public for anyone on the internet: the app's own sign-in decides (`signedIn`), and the files are read
// from the server's own folder, never from a path the browser can choose (the path is normalised and checked). DEV_DOCS_ACCESS=off in the environment switches it off altogether (404).
// It holds no employee's data: only the structure of the code, the comments written above it and what its self-tests check.
// The page loads its own files by relative address, so /developers goes to /developers/index.html first.
// Each app's route file:   export const dynamic = "force-dynamic";   export const GET = createDeveloperDocsRoute({ signedIn, brand });
// It uses the standard Response (no Next.js import), so dsp-shared needs no extra dependency for it.

import { readFile } from "node:fs/promises";
import { join, normalize, extname, sep } from "node:path";

export interface DeveloperDocsBrand {
  /** The letters in the badge of the sign-in notice: "ESS", "DSP". */
  badge: string;
  /** The colours of that badge: two gradient stops and the ink colour. */
  from: string;
  to: string;
  ink: string;
  /** What the "back" link says: "Back to ESS". */
  backText: string;
  /** Who to sign in to first: "ESS", "the intranet". */
  signInTo: string;
}

export interface DeveloperDocsOptions {
  /** True when the request comes from a signed-in person (the app's own session check). */
  signedIn: () => Promise<boolean>;
  brand: DeveloperDocsBrand;
}

type Ctx = { params: Promise<{ path?: string[] }> };

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const notFound = () => new Response("Not found", { status: 404 });

export function createDeveloperDocsRoute({ signedIn, brand }: DeveloperDocsOptions): (request: Request, ctx: Ctx) => Promise<Response> {
  const gate = (title: string, text: string, status: number) =>
    new Response(
      `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#090b10;color:#e8ebf3;font:16px/1.6 system-ui,sans-serif"><div style="max-width:440px;padding:32px;text-align:center"><div style="width:44px;height:44px;margin:0 auto 18px;border-radius:12px;background:linear-gradient(145deg,${brand.from},${brand.to});color:${brand.ink};font-weight:800;display:grid;place-items:center">${brand.badge}</div><h1 style="font-size:22px;margin:0 0 8px">${title}</h1><p style="color:#aab1c2;margin:0 0 22px">${text}</p><a href="/" style="color:#5ab8ff">${brand.backText}</a></div></body>`,
      { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
    );

  return async function GET(request: Request, ctx: Ctx): Promise<Response> {
    if ((process.env.DEV_DOCS_ACCESS || "").trim().toLowerCase() === "off") return notFound();
    const { path } = await ctx.params;
    if (!(await signedIn())) return gate("Developer reference", `Sign in to ${brand.signInTo} first, then open this page again. The reference is for signed-in staff.`, 401);
    if (!path || path.length === 0) return Response.redirect(new URL("/developers/index.html", request.url), 308);
    const root = join(process.cwd(), "developer-docs");
    const rel = normalize(path.join("/"));
    const file = join(root, rel);
    if (rel.startsWith("..") || !file.startsWith(root + sep)) return notFound();
    const type = TYPES[extname(file)];
    if (!type) return notFound();
    try {
      const body = await readFile(file);
      return new Response(new Uint8Array(body), { status: 200, headers: { "Content-Type": type, "Cache-Control": "private, max-age=300", "X-Robots-Tag": "noindex, nofollow" } });
    } catch {
      return gate("Not found", "The reference has no such file. It may not have been built yet: run npm run docs:api.", 404);
    }
  };
}
