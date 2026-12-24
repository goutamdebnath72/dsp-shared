// src/errorLog.ts
//
// THE ERROR LOG, FOR ALL THREE APPS (owner, 2026-12-15): ONE table, public.app_error_log, one row per DISTINCT error with a count, and a column `app` (intranet / ess / ims) that says whose it is. One table because the owner reads
// one place (npm run errors in the intranet), gets one daily digest, and the three apps share one database. SERVER ONLY (it uses node:crypto).
//   - THE INTRANET writes with its own database sign-in and keeps the triage by model, the alerts, the digest and the command (its src/lib/errorLog).
//   - ESS AND IMS have restricted database sign-ins (ess_app, ims_app) that cannot touch public.app_error_log. They write through ONE function only, error_intake.log_error (sql 35_error_log_all_apps.sql): it can add or count an error
//     and nothing else, so an app that is broken into cannot read, change or empty the log.
// What every app does the same way, from here: mask (errorScrub.ts), find the group (the fingerprint), rank by the fixed patterns (errorTriage.ts), limit what arrives (30 server records a minute), never throw, never call console.error
// itself (the server hook would report its own report), and only in production (and not when ERROR_LOG=off): a development run has its own files.
// The browser's half is errorLogClient.ts (the script) and errorLogRoute.ts (the route it posts to).

import { createHash } from "node:crypto";
import { createLimiter } from "./rateLimit";
import { fingerprintSource, pathOnly, scrubText } from "./errorScrub";
import { ruleVerdict, type ErrorFacts } from "./errorTriage";

export type AppName = "intranet" | "ess" | "ims";
export type Query = (sql: string, params?: unknown[]) => Promise<Array<Record<string, unknown>>>;
export interface RawError { source: "browser" | "server"; message: unknown; stack?: unknown; page?: unknown; agent?: unknown }
export interface CleanError { facts: ErrorFacts; stack: string; agent: string; fingerprint: string; app: AppName }

export const errorLogEnabled = (env: { NODE_ENV?: string; ERROR_LOG?: string } = process.env): boolean => env.NODE_ENV === "production" && (env.ERROR_LOG || "").toLowerCase() !== "off";

/** The same error in another app is another group; the intranet's own fingerprints stay exactly as they were before the log was shared. */
export function cleanError(raw: RawError, app: AppName = "intranet"): CleanError {
  const message = scrubText(raw.message, 1000) || "(no message)";
  const stack = scrubText(raw.stack, 3000);
  const page = pathOnly(raw.page);
  const agent = scrubText(raw.agent, 160);
  const fingerprint = createHash("sha1").update((app === "intranet" ? "" : `${app}|`) + fingerprintSource(raw.source, message, stack)).digest("hex");
  return { facts: { source: raw.source, message, stack, page }, stack, agent, fingerprint, app };
}

// ---- rows from the driver ----
/** TypeORM's own query() gives the rows of a SELECT or an INSERT ... RETURNING, but for an UPDATE or DELETE ... RETURNING it gives [rows, affectedCount]: this turns both into plain rows. */
export function rowsOf(raw: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(raw) && raw.length === 2 && Array.isArray(raw[0]) && typeof raw[1] === "number") return raw[0] as Array<Record<string, unknown>>;
  return Array.isArray(raw) ? (raw as Array<Record<string, unknown>>) : [];
}
export const fromDataSource = (ds: { query: (sql: string, params?: unknown[]) => Promise<unknown> }): Query => async (sql, params) => rowsOf(await ds.query(sql, params));

// ---- writing through the one function (ESS and IMS) ----
/** Cleans one error and records it through error_intake.log_error. Never throws; never uses console.error. Returns true when it was recorded. */
export async function recordViaIntake(query: Query, app: AppName, raw: RawError): Promise<boolean> {
  try {
    const c = cleanError(raw, app);
    const v = ruleVerdict(c.facts);
    await query(
      `SELECT error_intake.log_error($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [app, c.fingerprint, raw.source, c.facts.message, c.stack, c.facts.page ?? "/", c.agent, v?.severity ?? null, v?.note ?? null],
    );
    return true;
  } catch (e) {
    console.warn("error log: could not record an error:", e instanceof Error ? e.message : e);
    return false;
  }
}

// ---- the server's half ----
/** On Vercel I hand a write to the platform's waitUntil when it is there, so the function is not frozen before the record is saved. */
export function keepAlive(p: Promise<unknown>): void {
  try {
    const ctx = (globalThis as unknown as Record<symbol, { get?: () => { waitUntil?: (p: Promise<unknown>) => void } | undefined } | undefined>)[Symbol.for("@vercel/request-context")];
    ctx?.get?.()?.waitUntil?.(p);
  } catch {
    /* no platform helper here, so the write simply runs on */
  }
}

/** Turns what console.error was called with into one message, plus a stack when an Error was among the arguments. */
export function describeArgs(args: unknown[]): { message: string; stack?: string } {
  const err = args.find((a): a is Error => a instanceof Error);
  const text = args.map((a) => (typeof a === "string" ? a : a instanceof Error ? a.message : (() => { try { return JSON.stringify(a); } catch { return String(a); } })())).join(" ");
  return { message: text.slice(0, 1000), stack: err?.stack };
}

const NEXT_CONTROL_FLOW = /^NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR_FALLBACK)/;

/**
 * The server hooks of one app: `report` is the app's own way of recording a RawError (the intranet's with triage and alerts, ESS's and IMS's through recordViaIntake). It gives back
 *   install()          wraps console.error (the original runs first: terminal and host logs are unchanged), because the routes catch most failures, log them with console.error and answer with a message;
 *   onRequestError()   for Next's instrumentation onRequestError: every error a route, page or server action THROWS (Next's own redirect / not-found signals are not errors);
 *   record()           one error from the app's own code.
 * 30 records a minute from one server copy whatever happens (an outage cannot flood the table); an error raised while the log is being written is the writing's own and is not recorded again.
 */
export function createServerErrorLog(opts: { report: (raw: RawError) => Promise<void>; isBusy?: () => boolean; enabled?: () => boolean }) {
  const enabled = opts.enabled ?? (() => errorLogEnabled());
  const intake = createLimiter({ max: 30, windowMs: 60_000 });
  let busy = 0;
  async function record(raw: RawError): Promise<void> {
    if (!enabled() || !intake.take("server").ok) return;
    busy++;
    try {
      await opts.report(raw);
    } catch {
      /* the log must never break a request */
    } finally {
      busy--;
    }
  }
  async function onRequestError(err: unknown, request: { path?: string }, context: { routePath?: string }): Promise<void> {
    const e = err as { message?: string; stack?: string; digest?: string } | null;
    if (typeof e?.digest === "string" && NEXT_CONTROL_FLOW.test(e.digest)) return;
    await record({ source: "server", message: e?.message ?? String(err), stack: e?.stack, page: context?.routePath || request?.path });
  }
  function install(): void {
    const g = globalThis as unknown as { __dspErrorLogHook?: boolean };
    if (g.__dspErrorLogHook || !enabled()) return;
    g.__dspErrorLogHook = true;
    const native = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      native(...args);
      if (busy > 0 || opts.isBusy?.()) return;
      const d = describeArgs(args);
      keepAlive(record({ source: "server", message: d.message, stack: d.stack }));
    };
  }
  return { record, onRequestError, install };
}
