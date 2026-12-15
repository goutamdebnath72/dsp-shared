// src/errorLogRoute.ts
//
// THE ROUTE THE BROWSER'S ERRORS ARE POSTED TO, FOR ALL THREE APPS: each app's app/api/client-errors/route.ts is `export const POST = createClientErrorsHandler({ report })` (and `dynamic = "force-dynamic"`).
// It is open to a person who has not signed in (an error on the sign-in page matters too), so it is guarded like a public form: production only, same origin only, 8 KB at most, 10 reports a minute per address and 120 a minute in all
// from this server copy, and ALWAYS the same empty answer (204), so nothing can be learned from it. The texts are masked before they are stored (errorScrub.ts); the rows are grouped and capped (store / function).

import { clientIp, createLimiter } from "./rateLimit";
import { sameOrigin } from "./sameOrigin";
import { errorLogEnabled, keepAlive, type RawError } from "./errorLog";

const MAX_BODY = 8000;
const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export function createClientErrorsHandler(opts: { report: (raw: RawError) => Promise<unknown>; enabled?: () => boolean }) {
  const enabled = opts.enabled ?? (() => errorLogEnabled());
  const byAddress = createLimiter({ max: 10, windowMs: 60_000 });
  const inAll = createLimiter({ max: 120, windowMs: 60_000 });
  return async function POST(request: Request): Promise<Response> {
    if (!enabled()) return done();
    if (!sameOrigin(request.headers.get("origin"), request.headers.get("host"))) return done();
    if (!byAddress.take(clientIp(request.headers)).ok || !inAll.take("all").ok) return done();
    try {
      const text = await request.text();
      if (text.length > MAX_BODY) return done();
      const b = JSON.parse(text) as { message?: unknown; stack?: unknown; page?: unknown };
      if (typeof b?.message !== "string" || !b.message.trim()) return done();
      const work = opts.report({ source: "browser", message: b.message, stack: typeof b.stack === "string" ? b.stack : "", page: b.page, agent: request.headers.get("user-agent") });
      keepAlive(work);
      await work;
    } catch {
      /* a bad body is dropped without a word */
    }
    return done();
  };
}
