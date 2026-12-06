// src/profilePictureRoute.selftest.ts
// Run: npm test      (or: npx tsx src/profilePictureRoute.selftest.ts)
// Tests the picture route on an in-memory table and invented bytes (never a real person's picture).
import { createPictureRoute, createPictureStore, type PictureQuery, type PictureWho } from "./profilePictureRoute";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };
const done = () => { console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1); };

// a table in memory: answers the three statements the store sends
const rows = new Map<string, { mime: string; bytes: Uint8Array }>();
const query: PictureQuery = async (sql, params = []) => {
  if (sql.startsWith("select")) { const r = rows.get(String(params[0])); return r ? [{ mime: r.mime, bytes: r.bytes }] : []; }
  if (sql.startsWith("insert")) { rows.set(String(params[0]), { mime: String(params[1]), bytes: params[2] as Uint8Array }); return []; }
  if (sql.startsWith("delete")) { const had = rows.delete(String(params[0])); return [had ? [{ "?column?": 1 }] : [], had ? 1 : 0]; } // TypeORM's shape: [rows, count]
  throw new Error("unexpected sql");
};

const jpg = new Uint8Array(60); jpg.set([0xff, 0xd8, 0xff, 0xe0, 0, 16], 0); jpg.set([0xff, 0xc0, 0, 17, 8, 0, 192, 0, 192], 20);
const upload = (bytes: Uint8Array, origin?: string) => {
  const form = new FormData(); form.append("file", new Blob([bytes as BlobPart]), "p.jpg");
  return new Request("http://app.test/api/avatar", { method: "POST", body: form, headers: origin ? { origin, host: "app.test" } : { host: "app.test" } });
};

let who: PictureWho | null = { ticket: "111111" };
const audited: string[] = [];
let auditFails = false;
const route = createPictureRoute({
  whoAmI: async () => who,
  query: async () => query,
  audit: async (e) => { if (auditFails) throw new Error("audit down"); audited.push(`${e.action}:${e.ticket}`); },
});

async function main() {
  const get = (dest?: string) => route.GET(new Request("http://app.test/api/avatar", { headers: dest ? { "sec-fetch-dest": dest } : {} }));
  ok("nobody signed in: GET 401", (who = null, (await get()).status === 401));
  who = { ticket: "111111" };
  ok("no picture yet: GET 404", (await get()).status === 404);

  ok("a picture is stored (200)", (await route.POST(upload(jpg))).status === 200);
  const got = await get();
  ok("and read back with its type", got.status === 200 && got.headers.get("content-type") === "image/jpeg" && (await got.arrayBuffer()).byteLength === jpg.length);
  ok("the picture is shown to a page (image) and to the app's own script (empty), never to the address typed or opened in a new tab (document, iframe, embed)", (await get("image")).status === 200 && (await get("empty")).status === 200 && (await get("document")).status === 403 && (await get("iframe")).status === 403 && (await get("embed")).status === 403);
  ok("another person has none: the ticket is the session's, never the request's", (who = { ticket: "222222" }, (await get()).status === 404));
  who = { ticket: "111111" };
  ok("the change is on the audit trail", audited.join() === "profile.photo.set:111111");

  ok("a request from another site is refused (403)", (await route.POST(upload(jpg, "https://evil.test"))).status === 403);
  ok("a text file is refused (415)", (await route.POST(upload(new TextEncoder().encode("just some words, not a picture at all")))).status === 415);
  ok("a picture over 200 KB is refused (413)", (await route.POST(upload(new Uint8Array(210_000)))).status === 413);
  ok("a read-only session cannot change it (403)", (who = { ticket: "111111", readOnly: "View only." }, (await route.POST(upload(jpg))).status === 403));
  ok("nor remove it (403)", (await route.DELETE(new Request("http://app.test/api/avatar", { method: "DELETE" }))).status === 403);
  who = { ticket: "111111" };

  auditFails = true;
  ok("when the audit trail fails nothing is changed (503)", (await route.POST(upload(jpg))).status === 503 && (await createPictureStore(query).get("111111")) !== null);
  auditFails = false;

  ok("the picture is removed", (await route.DELETE(new Request("http://app.test/api/avatar", { method: "DELETE" }))).status === 200 && (await get()).status === 404);
  ok("removing what is not there is still fine", (await route.DELETE(new Request("http://app.test/api/avatar", { method: "DELETE" }))).status === 200);

  // ten writes a minute per person
  const fast = createPictureRoute({ whoAmI: async () => ({ ticket: "333333" }), query: async () => query });
  let last = 200;
  for (let i = 0; i < 11; i++) last = (await fast.POST(upload(jpg))).status;
  ok("the eleventh write in a minute is turned away (429)", last === 429);
  done();
}
void main();
