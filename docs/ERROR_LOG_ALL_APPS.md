# The error log for all three apps (Intranet, ESS, IMS)

Written 15 December 2026. This file says what the error log is, why it is built this way, where every piece lives, what to run once, how to read it, how to find the cause of a fault on Vercel, and what its limits are.
The code was written and tested on 15 December 2026. It is committed and pushed only when the owner says so; the status line at the end of this file says where it stands.

---

## 1. What problem it solves

On Vercel there is no terminal and no browser console that the developer can see. When something fails, the screen shows only a short red message, for example "The code service could not answer just now".
The real reason (a missing setting, an old copy of a shared file, a database refusing a sign-in) is known only to the server.

The Intranet already had an **error log**: a table in the database that keeps one row for every different error, with a count. On 14 December 2026 it found three real faults that nobody could see on screen:

| What the screen said | What the log said | The cause |
|---|---|---|
| "The code service could not answer just now" | `sailDestination is not a function` | Vercel was running an old compiled copy of dsp-shared |
| "The code could not be sent just now" | `No gateway is set up to send one-time codes` | The e-mail settings were not set on Vercel |
| "This tool is not set up securely yet" | (the message itself, read from the code) | `IMS_ACCESS_DATABASE_URL` was not set on Vercel |

The owner asked for two things:
1. The same log for ESS and IMS, not only the Intranet.
2. The browser console, brought into the database when the app runs on Vercel.

## 2. The decision: one log, not three

**One table, `public.app_error_log`, with a column `app`** (`intranet`, `ess` or `ims`).

Why one is wiser than three:
- The developer reads **one place** (`npm run errors` in the Intranet) and gets **one daily digest**.
- All three apps already share one Supabase database.
- One set of rules (masking, ranking, limits) written **once** in dsp-shared, as the project rule says.
- A later fourth app only needs three small files.

Why not three tables: three places to read, three digests, and the same code copied three times.

## 3. How it works (the picture)

```
 BROWSER (production only)                         SERVER (production only)
 ─────────────────────────                         ────────────────────────
 script in <head>                                  instrumentation.ts
  • uncaught errors                                 • onRequestError: every error a route/page throws
  • unhandled promise rejections                    • console.error wrapped: the routes' own caught errors
  • console.error, console.warn
  • failed API calls (500+ or no answer)
        │  POST /api/client-errors                         │
        ▼  (guarded, always empty 204)                     │
  report(raw error) ◄──────────────────────────────────────┘
        │
        ▼   mask → fingerprint → rank by fixed patterns
   ┌─────────────────────────────┬───────────────────────────────────────────┐
   │ INTRANET                    │ ESS and IMS                               │
   │ writes directly (own sign-in) │ write ONLY through the function           │
   │ + ranks unknown ones with   │ error_intake.log_error (their sign-ins      │
   │   the AI model              │ ess_app / ims_app cannot touch the table) │
   │ + announces serious ones    │                                           │
   └─────────────────────────────┴───────────────────────────────────────────┘
        │
        ▼
   public.app_error_log   (one row per DISTINCT error, with a count)
        │
        ▼
   daily digest (Vercel cron, Intranet) + `npm run errors`
```

An error is "the same" when its **fingerprint** is the same: the message without its numbers and quoted values, plus the first code location, plus the app (for ESS and IMS). A thousand people hitting one bug is one row with a count of a thousand.

## 4. What is sent, and what is not

**Browser, sent:**
- every uncaught error and unhandled promise rejection;
- `console.error` and `console.warn` (the page's own console still shows them as before);
- an API call that failed: the server answered **500 or more**, or the network gave **no answer**. Only the method and the path are sent, for example `HTTP 500 POST /api/step-up`. The query and the body are never sent.

**Browser, not sent, on purpose:**
- `console.log`, `console.info`, `console.debug`: chatter, and may carry what the person is looking at;
- refusals such as 401, 403, 404 (normal behaviour);
- a call the page itself cancelled;
- failed pictures, and anything that comes from a browser extension.

**Limits in the browser:** at most **8 different** reports per page load; a repeat is not sent again.

**Server, sent:** every error a route, page or server action throws (Next's own redirect and not-found signals are not errors), and everything the code writes with `console.error`.

**Only in production.** A development run does not write to the log (it has its own files: `.dev-server.log`, `.browser-console.log`). `ERROR_LOG=off` in the environment switches it off everywhere.

## 5. Privacy

Every text is masked **on the server before it is stored** (`dsp-shared/errorScrub.ts`):
- e-mail addresses → `[email]`
- six-digit numbers (ticket, P.No., PIN) and numbers of seven digits or more (phones) → `#`
- the values in a database message `Key (name)=(value)` → `Key (name)=(#)`
- tokens, long secrets, `Bearer …` → `[token]` / `[secret]`
- a link keeps its address but loses its query
- a page is stored as its **path** only (no query, no fragment)

**Not masked: a person's name.** The rule for everybody who writes code: **never write a person's name into `console.error` or `console.warn`.**

The text sent to the AI model (Intranet only) is masked further: no names, no numbers, quoted words hidden, and only code locations of the stack.

The table is closed to the browser (row level security on, nothing granted to `anon` or `authenticated`).

## 6. Who may write, and how (the safety design)

| App | Database sign-in | How it writes |
|---|---|---|
| Intranet | `postgres` (owner) | directly into `public.app_error_log` |
| ESS | `ess_app` (restricted) | only by calling `error_intake.log_error(...)` |
| IMS | `ims_app` (restricted) | only by calling `error_intake.log_error(...)` |

`ess_app` and `ims_app` have **no right** on the table. The function:
- runs with the owner's rights (`SECURITY DEFINER`) and a fixed `search_path`;
- accepts only `app` = `ess` or `ims`, `source` = `browser` or `server`, and a 40-character hexadecimal fingerprint;
- adds a row, or counts one more of the same fingerprint (a **resolved** error that comes back becomes **new** again);
- refuses to add a **new** error when that app and source already hold 1,500 rows (a flood of invented errors is bounded; counting an old error still works).

So an app that is broken into can add noise, but cannot read, change or empty the log.

The browser route `/api/client-errors` is open to a person who has not signed in (an error on the sign-in page matters too), so it is guarded like a public form: production only, same origin, 8 KB at most, 10 reports a minute per address, 120 a minute in all from one server copy, and **always the same empty 204 answer**, so nothing can be learned from it.
On the server side, one server copy records at most **30 errors a minute**.

## 7. Ranking and telling the developer

Three ranks: **serious** (something is broken for people), **minor** (little harm or a one-off), **noise** (not the app's fault: an extension, a lost connection).

1. **Fixed patterns first** (free, instant, always the same): a missing package, a database that cannot be reached, a missing table or column, a function timeout → serious; a lost connection, a resize notice, an extension → noise; a chunk that could not load → minor.
2. **Intranet's own errors:** if no pattern knows it, the AI model ranks it once (at most 20 an hour); a serious one is announced.
3. **ESS and IMS errors:** the pattern rank is stored at once. If no pattern knows it, the row stays **unrated** until the Intranet's daily digest ranks it with the model (up to 10 each day) and announces a serious one.
4. **Announcing:** one outgoing channel, `ERROR_ALERT_WEBHOOK_URL` (Slack, Teams, Discord, ntfy or similar). Until it is set, nothing leaves the app and the developer reads the log with `npm run errors`.
5. **Daily digest:** Vercel's scheduler calls `/api/cron/error-digest` once a day. It cleans the log (resolved rows after 30 days, everything after 90, at most 1,000 rows per app and source), and sends **one** notice of what is new, what serious errors are still open, what is not ranked, and whether any part is nearly full (80%). A quiet day sends nothing. The route does nothing at all without `CRON_SECRET`.

## 8. What to run once (after the code is pushed)

1. **Run the SQL file once** in the Supabase SQL editor, as the owner:
   `dsp-intranet/src/lib/nl2sql/sql/35_error_log_all_apps.sql`
   To copy it to the clipboard:
   `cd /Users/apple/projects/dsp-intranet && pbcopy < /Users/apple/projects/dsp-intranet/src/lib/nl2sql/sql/35_error_log_all_apps.sql`
   It adds the column `app`, makes the schema `error_intake`, the function `error_intake.log_error`, and grants `EXECUTE` to `ims_app` and `ess_app`. It is safe to run more than once.
2. Nothing else. No new setting on Vercel. (Optional settings are listed in section 9.)

Until the SQL has run, ESS and IMS errors are **not saved** (the write fails quietly with a warning; nothing breaks). The Intranet adds the `app` column by itself on first use.

## 9. Settings (environment variables)

| Name | Where | Meaning |
|---|---|---|
| `ERROR_LOG=off` | any app | switches the log off |
| `CRON_SECRET` | Intranet, Vercel | lets Vercel's scheduler call the digest route (without it the route answers 404) |
| `ERROR_ALERT_WEBHOOK_URL` | Intranet | the web address that receives the announcements (https only) |
| `GEMINI_API_KEY` or `GROQ_API_KEY` | Intranet | lets the model rank errors the patterns do not know |

## 10. How to read the log

From the Intranet project folder (it reads `.env.local`, so it needs your own machine):

```
cd /Users/apple/projects/dsp-intranet && npm run errors                      # the open errors, serious first
cd /Users/apple/projects/dsp-intranet && npm run errors -- all               # everything, resolved too
cd /Users/apple/projects/dsp-intranet && npm run errors -- serious           # only the serious ones
cd /Users/apple/projects/dsp-intranet && npm run errors -- show 12           # one error in full (message, page, note, stack)
cd /Users/apple/projects/dsp-intranet && npm run errors -- seen 12           # you have looked: it is not announced again
cd /Users/apple/projects/dsp-intranet && npm run errors -- resolve 12        # fixed: announced again only if it comes back
cd /Users/apple/projects/dsp-intranet && npm run errors -- digest            # run the daily digest now
```

Every line shows the **app** (`intranet`, `ess`, `ims`), the rank, the status, the source (`browser` or `server`), how many times, when last, the page and the message.

### Finding the cause of a red message on Vercel (the way it was done on 14 December)

1. Press the button on the live site, so that the error happens.
2. Run `npm run errors` and look at the newest line, or run a read-only query on `public.app_error_log` ordered by `last_seen`.
3. Read the message. Typical meanings:
   - `… is not a function` right after a change in dsp-shared → Vercel has an old copy (section 12).
   - `No gateway is set up to send one-time codes` → a setting for e-mail or SMS is missing on Vercel.
   - `IMS_ACCESS_DATABASE_URL is not set` → that setting is missing on Vercel.
   - `relation "…" does not exist`, `permission denied for …` → a SQL file was not run, or a sign-in lacks a right.
4. A setting added on Vercel is read only by a **new deployment**: Deployments → latest → Redeploy.

## 11. Where every piece lives

### dsp-shared (written once)
| File | What it holds |
|---|---|
| `src/errorScrub.ts` | the masking, `pathOnly`, `stackFrames`, `fingerprintSource` |
| `src/errorTriage.ts` | the fixed patterns, the model's prompt and answer reading |
| `src/errorLog.ts` | `cleanError`, `recordViaIntake` (ESS/IMS), `createServerErrorLog` (console hook, Next's thrown errors, 30 a minute), `keepAlive`, `fromDataSource` |
| `src/errorLogClient.ts` | the browser script (`CLIENT_ERROR_SCRIPT`) and the route address |
| `src/errorLogRoute.ts` | `createClientErrorsHandler`, the guarded route |
| `src/errorLog.selftest.ts` | 24 checks (run by `npm test` of dsp-shared) |

### Intranet (`dsp-intranet`)
- `src/lib/errorLog/` keeps its old file names; `scrub.ts`, `triage.ts`, `adapter.ts` and `clientReport.ts` only re-export from dsp-shared.
- `store.ts` (the table, `app` column, record, list, prune), `report.ts` (rank and announce), `alert.ts`, `digest.ts` (now also ranks other apps' unrated rows), `serverHook.ts` (uses the shared hooks).
- `src/app/api/client-errors/route.ts`, `src/app/api/cron/error-digest/route.ts`, `src/instrumentation.ts`, `scripts/errors.ts`.
- `src/lib/nl2sql/sql/31_app_error_log.sql` (the table) and `src/lib/nl2sql/sql/35_error_log_all_apps.sql` (the `app` column, the function and the grants).

### ESS (`dsp-ess`)
`src/lib/errorLog.ts`, `src/instrumentation.ts`, `src/app/api/client-errors/route.ts`, and the script in `src/app/layout.tsx`.

### IMS (`ims-revamp`)
`lib/error-log.ts`, `instrumentation.ts`, `app/api/client-errors/route.ts`, and the script in `app/layout.tsx`. The route is on the "open on purpose" list in `lib/api-guard.test.mjs`.

## 12. A lesson that belongs here: Vercel kept an old copy of dsp-shared

dsp-shared keeps the version number `1.0.1` while its commits change. Next treats everything in `node_modules` as unchanged while the version stays the same, so a build with Vercel's cache went on using **old compiled shared code** after the lock file had moved. The live Intranet failed with `sailDestination is not a function` while the dev server, with a fresh copy, worked.

The cure is `keepSharedFresh(config)` from `dsp-shared/webpackFresh` inside the `webpack:` hook of each app's `next.config`. IMS and ESS had it; the **Intranet did not until 15 December 2026**. A new app must have it from the start.
(`"installCommand": "npm ci"` was also added to the three `vercel.json` files on 14 December. It was not the cause, but it does no harm.)

## 13. Limits to know

- The limiters (30 a minute on the server, 10 a minute per address on the route) live in the memory of **one server copy**. On Vercel several copies may answer, so the real ceiling is the limit times the copies. That still stops a script from one machine.
- A **name** is not masked (section 5).
- A preview deployment on Vercel is also "production" and writes to the same table.
- An ESS or IMS error that no pattern knows stays **unrated** until the next daily digest.
- ESS and IMS rows can be read, ranked, marked seen and resolved only from the Intranet (`npm run errors`), by design.
- The log shows what the code reports. A fault that produces no error (a wrong result with no exception) is not in it.

## 14. Tests

- dsp-shared: `npx tsx src/errorLog.selftest.ts` (24 checks: fingerprints, masking, the write through the function, the server hooks, the browser script in a sandbox, the route's guards).
- Intranet: `npx tsx --tsconfig tsconfig.json src/lib/errorLog/errorLog.selftest.ts` (54 checks, including the SQL read by a real SQL parser).
- IMS: `npm test` (468 checks; includes the guard that lists open API routes).
- ESS: `npm run selftest` (the layout check for the error reporter is in `src/lib/dev/consoleBridge.selftest.ts`).

## 15. Rollback

- Switch it off at once, with no deployment of code: set `ERROR_LOG=off` in the app's Vercel environment and redeploy.
- Remove the write path for ESS and IMS: `DROP FUNCTION error_intake.log_error(text, text, text, text, text, text, text, text, text); DROP SCHEMA error_intake;` (the `app` column can stay).

## 16. Status

| Item | Status on 15 December 2026 |
|---|---|
| dsp-shared code and tests | written and passing, **not yet committed or pushed** |
| Intranet, ESS, IMS wiring | written and passing, **not yet committed or pushed** |
| `35_error_log_all_apps.sql` | written; **the owner must run it once** after the push |
