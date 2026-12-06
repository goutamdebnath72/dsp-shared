// src/profilePictureRoute.ts   (dsp-shared: SERVER side of the one picture per person)
//
// The three apps (intranet, ESS, IMS) show the SAME picture of a person, kept in ONE row of `ess.profile_photo` (ticket_no, mime, bytes, updated_at; sql/16 and sql/22 of ESS). Setting it in any app changes it for all three,
// and a person's picture costs one small row (about 10-20 KB) instead of one per app.
// This file is the whole of the server work, written once. Each app's route file only says WHO is signed in and HOW to reach the database:
//
//   // app/api/avatar/route.ts
//   const handlers = createPictureRoute({ whoAmI: async () => ..., query: async () => (sql, params) => dataSource.query(sql, params) });
//   export const dynamic = "force-dynamic";
//   export const GET = handlers.GET; export const POST = handlers.POST; export const DELETE = handlers.DELETE;
//
// GET     (to a page or the app's own script only, not to a navigation: pictureGuard.ts) the picture of the SIGNED-IN person, nobody else's: the ticket comes from whoAmI() (the server-side session), never from the address. No picture gives 404.
// POST    (multipart, one "file") puts or replaces it: a JPEG, PNG or WebP of at most 200 KB, judged by its own first bytes.
// DELETE  removes it.
// Both writes are refused for a request from another site, for a read-only session (`readOnly` from whoAmI: ESS's "viewing as another employee"), and past ten a minute; and they are written to the audit trail first when the app gives one.
// Portability note (Oracle later): the SQL is Postgres (ON CONFLICT, bytea); only createPictureStore changes then.

import { MAX_PICTURE_BYTES, sniffImage } from "./profilePicture";
import { pictureRouteAllowed, refusePicture } from "./pictureGuard";
import { rowsOf } from "./queryRows";
import { sameOrigin } from "./sameOrigin";

/** Any way to run one SQL statement with $1, $2 ... parameters (TypeORM's DataSource.query, or a pg client). */
export type PictureQuery = (sql: string, params?: unknown[]) => Promise<unknown>;

export interface PictureStore {
  get(ticket: string): Promise<{ mime: string; bytes: Uint8Array } | null>;
  save(ticket: string, mime: string, bytes: Uint8Array): Promise<void>;
  /** True when there was a picture to remove. */
  remove(ticket: string): Promise<boolean>;
}

export interface PictureWho {
  /** Whose picture it is: the signed-in person's ticket number. */
  ticket: string;
  /** Who is really signed in (for the audit trail); default: ticket. */
  actor?: string;
  /** Set (to the reason shown) when this session may look but not change anything. */
  readOnly?: string;
}

export interface PictureAuditEvent {
  actor: string;
  ticket: string;
  action: "profile.photo.set" | "profile.photo.remove";
  detail?: Record<string, unknown>;
}

export interface PictureRouteConfig {
  /** The signed-in person from the SERVER-SIDE session, or null when nobody is signed in. */
  whoAmI: () => Promise<PictureWho | null>;
  /** The app's database door (called per request, so the connection may be made lazily). */
  query: () => Promise<PictureQuery>;
  /** Written BEFORE a change; when it throws, nothing is changed and the person gets "could not be saved". */
  audit?: (event: PictureAuditEvent) => Promise<void>;
  /** Table of the pictures; default is the shared one. */
  table?: string;
  /** Tries a minute per person for the two writes. */
  writesPerMinute?: number;
}

export const PICTURE_TABLE = "ess.profile_photo";
const PRIVATE = { "Cache-Control": "private, no-cache" };
const TOO_BIG = `The picture is too big: at most ${MAX_PICTURE_BYTES / 1024} KB.`;

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { ...PRIVATE, "Content-Type": "application/json" } });
const empty = (status: number) => new Response(null, { status, headers: PRIVATE });

/** Reads, writes and removes the stored picture of one ticket. */
export function createPictureStore(query: PictureQuery, table: string = PICTURE_TABLE): PictureStore {
  return {
    async get(ticket) {
      const rows = rowsOf(await query(`select mime, bytes from ${table} where ticket_no = $1 limit 1`, [ticket])) as Array<{ mime: unknown; bytes: unknown }>;
      const row = rows[0];
      return row ? { mime: String(row.mime), bytes: row.bytes as Uint8Array } : null;
    },
    async save(ticket, mime, bytes) {
      await query(
        `insert into ${table} (ticket_no, mime, bytes, updated_at) values ($1, $2, $3, now()) on conflict (ticket_no) do update set mime = excluded.mime, bytes = excluded.bytes, updated_at = now()`,
        [ticket, mime, Buffer.from(bytes)],
      );
    },
    async remove(ticket) {
      return rowsOf(await query(`delete from ${table} where ticket_no = $1 returning 1`, [ticket])).length > 0;
    },
  };
}

/** A tiny per-person limiter for the writes (one server copy; enough to stop a runaway script). */
function writeLimiter(max: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}

export function createPictureRoute(config: PictureRouteConfig) {
  const table = config.table ?? PICTURE_TABLE;
  const allow = writeLimiter(config.writesPerMinute ?? 10);
  const store = async () => createPictureStore(await config.query(), table);

  /** The checks both writes share: own site, signed in, may change, not too fast. Gives the person, or the answer to send. */
  async function writer(request: Request): Promise<{ who: PictureWho } | { refuse: Response }> {
    if (!sameOrigin(request.headers.get("origin"), request.headers.get("host"))) return { refuse: empty(403) };
    const who = await config.whoAmI();
    if (!who) return { refuse: empty(401) };
    if (who.readOnly) return { refuse: json({ error: who.readOnly }, 403) };
    if (!allow(who.actor ?? who.ticket)) return { refuse: json({ error: "Too many tries in a minute. Please wait a little." }, 429) };
    return { who };
  }

  async function GET(request: Request): Promise<Response> {
    // a picture is answered to a page that shows it and to the app's own script, never to the address typed or opened in a new tab (pictureGuard.ts): from there it could be saved
    if (!pictureRouteAllowed(request.headers)) return refusePicture();
    const who = await config.whoAmI();
    if (!who) return empty(401);
    let picture: { mime: string; bytes: Uint8Array } | null = null;
    try {
      picture = await (await store()).get(who.ticket);
    } catch {
      return empty(404); // a missing table or a broken connection shows the person's initials, never an error page
    }
    if (!picture) return empty(404);
    return new Response(new Uint8Array(picture.bytes), { headers: { ...PRIVATE, "Content-Type": picture.mime, "X-Content-Type-Options": "nosniff" } });
  }

  async function POST(request: Request): Promise<Response> {
    const w = await writer(request);
    if ("refuse" in w) return w.refuse;
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_PICTURE_BYTES + 8192) return json({ error: TOO_BIG }, 413);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return json({ error: "No picture was sent." }, 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length > MAX_PICTURE_BYTES) return json({ error: TOO_BIG }, 413);
    const kind = sniffImage(bytes);
    if (!kind) return json({ error: "That is not a JPEG, PNG or WebP picture." }, 415);
    try {
      await config.audit?.({ actor: w.who.actor ?? w.who.ticket, ticket: w.who.ticket, action: "profile.photo.set", detail: { mime: kind.mime, bytes: bytes.length } });
      await (await store()).save(w.who.ticket, kind.mime, bytes);
    } catch {
      return json({ error: "The picture could not be saved just now. Please try again." }, 503);
    }
    return json({ ok: true }, 200);
  }

  async function DELETE(request: Request): Promise<Response> {
    const w = await writer(request);
    if ("refuse" in w) return w.refuse;
    try {
      await config.audit?.({ actor: w.who.actor ?? w.who.ticket, ticket: w.who.ticket, action: "profile.photo.remove" });
      await (await store()).remove(w.who.ticket);
    } catch {
      return json({ error: "The picture could not be removed just now. Please try again." }, 503);
    }
    return json({ ok: true }, 200);
  }

  return { GET, POST, DELETE };
}
