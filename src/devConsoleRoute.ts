// src/devConsoleRoute.ts   (dsp-shared)
//
// The ONE server half of the browser-console bridge: POST /api/dev/console { entries: [{ t, l, p, m }] }, DEVELOPMENT ONLY (404 in production).
// It writes the browser's console to `.browser-console.log` in the app's project folder (see consoleBridge.ts). It starts afresh when the dev server starts: the first write of a server process empties the file.
// It holds no personal data of its own and answers 404 in production, so nothing here can be reached on the live host.
// Each app's route file is three lines:   export const dynamic = "force-dynamic";   export const POST = createConsoleRoute();
// It uses the standard Response (no Next.js import), so dsp-shared needs no extra dependency for it.

import { appendFile, stat, writeFile } from "fs/promises";
import path from "path";
import { cleanEntries, formatEntries, MAX_BODY_CHARS, MAX_FILE_BYTES } from "./consoleBridge";

// I keep this on globalThis: a hot reload of the route file must not empty the log in the middle of a session.
const g = globalThis as unknown as { __dspBrowserLogStarted?: boolean };

const empty = (status: number) => new Response(null, { status });

export function createConsoleRoute(): (request: Request) => Promise<Response> {
  return async function POST(request: Request): Promise<Response> {
    if (process.env.NODE_ENV === "production") return empty(404);
    try {
      const file = path.join(process.cwd(), ".browser-console.log");
      const text = await request.text();
      if (text.length > MAX_BODY_CHARS) return empty(413);
      const entries = cleanEntries(JSON.parse(text));
      if (!entries.length) return empty(204);
      let fresh = !g.__dspBrowserLogStarted;
      if (!fresh) fresh = await stat(file).then((s) => s.size > MAX_FILE_BYTES, () => false);
      g.__dspBrowserLogStarted = true;
      const body = formatEntries(entries);
      if (fresh) await writeFile(file, body);
      else await appendFile(file, body);
      return empty(204);
    } catch {
      return empty(400);
    }
  };
}
