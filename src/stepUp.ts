// src/stepUp.ts
//
// THE STEP-UP DOOR, FOR ALL THREE APPS: a place that must not open to a person on his sign-in alone opens only after a one-time code, sent to a phone, has been typed (owner, 2026-12-12). SERVER ONLY (it uses node:crypto);
// the screen is src/StepUpDoor.tsx. Pure: the clock, the secret, the environment, the person's authority and the code machinery come in, so every rule is tested without a phone or a database.
// Each place has a SCOPE (its own name): a code asked for one scope opens only that scope, and never a password change.
//   - THE CODE: src/oneTimeCode.ts, kept under the key "<scope>:<ticket>@<since>".
//   - WHO MAY EVEN ASK: only a person the app says is authorised for the scope right now (`since` is not null). The app asks its own database every time.
//   - WHERE IT GOES: only to the mobile number (else e-mail) on the signed-in person's own record. The browser never names a number.
//   - THE ONE EXCEPTION, FOR THE DEVELOPER ONLY: on a developer's machine (NODE_ENV not production AND APP_PHASE not "production") with OTP_DEV_ALT_MOBILE set, the person is asked each time where to send it: to the number on
//     record, or to that developer number. The number is fixed in the environment, never typed on a screen and never sent by the browser (it can only say "registered" or "developer"). In production the choice does not exist.
//   - THE E-MAIL CHOICE (owner, 2026-12-14): when the fixed e-mail below is set AND the signed-in person's own record has a SAIL e-mail (name@sail.in), the person is asked where to send the code: his own SAIL e-mail (first) or the fixed
//     address (second, the administrator's). The browser sends only the word "sail" or "fixed"; both addresses come from the server (the person's record, the environment) and are shown MASKED. A person with no SAIL e-mail on record is not asked: the code goes to the fixed address.
//   - THE PASS: once the right code is typed, a signed cookie (this scope, this ticket, issued at, expires at; HttpOnly, SameSite=Strict). It carries no code and no authority.
//   - WITHDRAWAL IS AT ONCE: `since` is the moment this person's authority began (the HOD: 0). A pass issued before it is refused, so a person whose authority was withdrawn (and perhaps given again later) holds no old pass; a code
//     asked for before is under another key and cannot be used; and the status call takes the cookie away from a person who is no longer authorised.

import { createHmac, timingSafeEqual } from "node:crypto";
import { maskDestination, sendOtp, verifyOtp, OTP_TTL_SEC, type Destination, type OtpDeps } from "./oneTimeCode";

export interface StepUpScope {
  /** The scope's own name: letters, digits and underscore */
  name: string;
  /** What the code opens, in words, for the SMS ("the IMS access manager") */
  opens: string;
  /** How long the pass lasts; 15 minutes when not said */
  ttlSec?: number;
}

export const STEP_UP_TTL_SEC = 15 * 60;
/** The cookie is sent to every /api route of the app (the pages that need it are under it); HttpOnly and SameSite=Strict keep it from anything else. */
export const STEP_UP_PATH = "/api";

export interface StepUpEnv { NODE_ENV?: string; APP_PHASE?: string; STEP_UP_OTP?: string; IMS_ACCESS_OTP?: string; OTP_DEV_ALT_MOBILE?: string; OTP_EMAIL_TO?: string }

const ttlOf = (s: StepUpScope) => s.ttlSec ?? STEP_UP_TTL_SEC;
export const stepUpCookieName = (s: StepUpScope): string => `stepup_${s.name}`;
export const stepUpKey = (s: StepUpScope, ticket: string, since: number): string => `${s.name}:${ticket}@${since}`;
export const stepUpMessage = (s: StepUpScope) => (code: string): string => `${code} is your DSP Intranet code to open ${s.opens}. It is valid for ${OTP_TTL_SEC / 60} minutes. Do not tell it to anybody.`;

/** Only the exact word "production" (any case) is production; empty or anything else is development */
export const isProductionPhase = (phase: string | undefined | null): boolean => (phase ?? "").trim().toLowerCase() === "production";
const production = (env: StepUpEnv) => env.NODE_ENV === "production" || isProductionPhase(env.APP_PHASE);

/** Is the code required? Always, in production. On a developer's machine it can be switched off with STEP_UP_OTP=off (or the older IMS_ACCESS_OTP=off) for tests that cannot receive a code; in production that word is ignored. */
export function stepUpRequired(env: StepUpEnv): boolean {
  if (production(env)) return true;
  const off = (v?: string) => (v ?? "").trim().toLowerCase() === "off";
  return !(off(env.STEP_UP_OTP) || off(env.IMS_ACCESS_OTP));
}

export type SendTo = "registered" | "developer";

/** The developer's own number, when (and only when) the choice is allowed here: not production, and ten digits set in the environment. */
export function developerDestination(env: StepUpEnv): Destination | null {
  if (production(env)) return null;
  const digits = String(env.OTP_DEV_ALT_MOBILE ?? "").replace(/\D/g, "");
  return digits.length >= 10 ? { channel: "sms", to: digits.slice(-10) } : null;
}

/** THE FIXED E-MAIL, when the owner has set one (OTP_EMAIL_TO): every code goes to this one address, in every environment (production too), and nowhere else. Set only in the host's environment; the browser can neither name nor change it. */
export function fixedDestination(env: StepUpEnv): Destination | null {
  const email = String(env.OTP_EMAIL_TO ?? "").trim();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? { channel: "email", to: email } : null;
}

/** The one mail domain a code may be sent to besides the fixed address: SAIL's own. */
export const SAIL_MAIL_DOMAIN = "sail.in";

/** The signed-in person's own SAIL e-mail (name@sail.in) as a destination; null when his record has none (any other domain does not count). */
export function sailDestination(email: string | null | undefined): Destination | null {
  const e = String(email ?? "").trim();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.toLowerCase().endsWith(`@${SAIL_MAIL_DOMAIN}`) ? { channel: "email", to: e } : null;
}

export interface Choice {
  /** Is the person asked where to send it? (only for the developer, never in production) */
  asked: boolean;
  registeredMasked: string | null;
  developerMasked: string | null;
  /** The fixed e-mail, masked (a•••@gmail.com), when every code goes to one address: then nothing is asked */
  fixedMasked: string | null;
  /** The person's own SAIL e-mail, masked (a•••@sail.in): offered together with the fixed address, so then `asked` is true */
  sailMasked: string | null;
}

/** What the screen may know about the choice: whether it is asked, and the two numbers MASKED (XXXXXX1234). */
export function choiceOf(env: StepUpEnv, registered: Destination | null, sail: Destination | null = null): Choice {
  const fixed = fixedDestination(env);
  const dev = fixed ? null : developerDestination(env);
  const sailOffered = fixed && sail ? sail : null;
  return { asked: !!dev || !!sailOffered, registeredMasked: registered && !fixed ? maskDestination(registered) : null, developerMasked: dev ? maskDestination(dev) : null, fixedMasked: fixed ? maskDestination(fixed) : null, sailMasked: sailOffered ? maskDestination(sailOffered) : null };
}

/** Where this code goes. `want` is only a word from the browser; "developer" is honoured only where developerDestination allows it, anything else means the number on record. null = nowhere to send. */
export function chooseDestination(env: StepUpEnv, registered: Destination | null, want: unknown, sail: Destination | null = null): Destination | null {
  const fixed = fixedDestination(env);
  if (fixed) {
    if (want === "sail") return sail; // his own SAIL e-mail, only when his record has one (null = nowhere: the person is told)
    return fixed; // "fixed", or anything else, means the fixed address
  }
  if (want === "developer") return developerDestination(env);
  return registered;
}

// ---- the pass (a signed cookie value: "<issuedAt>.<expiresAt>.<signature>") ----
const sign = (secret: string, s: StepUpScope, ticket: string, issuedAt: number, expiresAt: number): string => createHmac("sha256", secret).update(`stepup|${s.name}|${ticket}|${issuedAt}|${expiresAt}`).digest("hex");

export function makePass(secret: string, s: StepUpScope, ticket: string, now: number): string {
  const expiresAt = now + ttlOf(s) * 1000;
  return `${now}.${expiresAt}.${sign(secret, s, ticket, now, expiresAt)}`;
}

/** Seconds this pass still has (0 = not valid): made by this server's secret, for THIS scope and THIS ticket, not expired, and issued at or after `since` (the moment this person's authority began). */
export function passLeftSec(secret: string, s: StepUpScope, ticket: string, value: string | null | undefined, now: number, since: number): number {
  if (!secret || !ticket || !value) return 0;
  const parts = value.split(".");
  if (parts.length !== 3) return 0;
  const issuedAt = Number(parts[0]);
  const expiresAt = Number(parts[1]);
  if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt) || expiresAt <= now || issuedAt < since || issuedAt > now + 60_000) return 0;
  const want = Buffer.from(sign(secret, s, ticket, issuedAt, expiresAt));
  const got = Buffer.from(parts[2]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return 0;
  return Math.max(1, Math.ceil((expiresAt - now) / 1000));
}
export const passValid = (secret: string, s: StepUpScope, ticket: string, value: string | null | undefined, now: number, since: number): boolean => passLeftSec(secret, s, ticket, value, now, since) > 0;

/** Reads one cookie from a Cookie header. */
export function cookieOf(header: string | null | undefined, name: string): string | null {
  for (const part of String(header ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

/** The Set-Cookie line that gives the pass (secure: only over https, as in production) or, with an empty value, takes it away. */
export function passCookie(s: StepUpScope, value: string, secure: boolean): string {
  return `${stepUpCookieName(s)}=${value}; Path=${STEP_UP_PATH}; HttpOnly; SameSite=Strict; Max-Age=${value ? ttlOf(s) : 0}${secure ? "; Secure" : ""}`;
}

/** The strict same-origin rule of these requests: an Origin header must be there and name this host (a request with none is refused). */
export function isStrictSameOrigin(origin: string | null | undefined, host: string | null | undefined): boolean {
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

// ---- the guard of any other route ----
export interface StepUpGuardCtx {
  scope: StepUpScope;
  env: StepUpEnv;
  ticket: string | null;
  /** When this person's authority for the scope began (HOD: 0); null = not authorised now */
  since: number | null;
  /** The cookie value the browser sent */
  pass: string | null;
  secret: string;
  now: number;
  secure: boolean;
}
export type StepUpGuardReply = { ok: true } | { ok: false; status: number; body: { error: string; code: "otp_required" | "not_authorised" }; setCookie?: string };

/** The check every route of a gated place makes after it knows the person: ok, or the refusal to send back. A person not authorised now also has the cookie taken away. */
export function guardStepUp(c: StepUpGuardCtx): StepUpGuardReply {
  if (c.since === null) return { ok: false, status: 403, body: { error: "You are not authorised for this.", code: "not_authorised" }, setCookie: passCookie(c.scope, "", c.secure) };
  if (!stepUpRequired(c.env)) return { ok: true };
  if (c.ticket && passValid(c.secret, c.scope, c.ticket, c.pass, c.now, c.since)) return { ok: true };
  return { ok: false, status: 403, body: { error: "Please confirm it is you with a one-time code first.", code: "otp_required" } };
}

// ---- the route of the door itself: { op: "status" | "send" | "verify" } ----
export interface StepUpRouteCtx {
  scope: StepUpScope;
  env: StepUpEnv;
  ticket: string | null;
  /** When this person's authority for the scope began (HOD: 0); null = not authorised now */
  since: number | null;
  /** The person's own destination, from his own record */
  registered: Destination | null;
  /** The person's own SAIL e-mail (name@sail.in) from his own record, if any (see sailDestination) */
  sailEmail?: Destination | null;
  pass: string | null;
  secret: string;
  now: number;
  otp: OtpDeps | null;
  secure: boolean;
}
export interface StepUpRouteReply { status: number; body: Record<string, unknown>; setCookie?: string }

const reply = (status: number, body: Record<string, unknown>, setCookie?: string): StepUpRouteReply => ({ status, body, ...(setCookie ? { setCookie } : {}) });

export async function handleStepUp(body: unknown, c: StepUpRouteCtx): Promise<StepUpRouteReply> {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const op = typeof b.op === "string" ? b.op : "";
  if (!["status", "send", "verify"].includes(op)) return reply(400, { error: "Unknown operation." });
  if (!c.ticket) return reply(401, { error: "Please sign in." });
  if (c.since === null) return reply(403, { error: "You are not authorised for this.", code: "not_authorised" }, passCookie(c.scope, "", c.secure)); // the old pass goes too

  const required = stepUpRequired(c.env);
  const left = required ? passLeftSec(c.secret, c.scope, c.ticket, c.pass, c.now, c.since) : 0;
  const verified = !required || left > 0;
  if (op === "status") return reply(200, { required, verified, ...(left > 0 ? { passLeftSec: left } : {}), choice: choiceOf(c.env, c.registered, c.sailEmail ?? null) });
  if (!required) return reply(200, { ok: true, required, verified: true });
  if (!c.otp) return reply(503, { error: "The code service is not available just now. Please try again later." });

  const key = stepUpKey(c.scope, c.ticket, c.since);
  if (op === "send") {
    const dest = chooseDestination(c.env, c.registered, b.to, c.sailEmail ?? null);
    if (!dest) return reply(400, { error: b.to === "sail" ? "No SAIL e-mail is recorded for you, so a code cannot be sent there." : b.to === "developer" ? "No developer number is set." : "No mobile number is recorded for you, so a code cannot be sent." });
    const r = await sendOtp({ ...c.otp, message: c.otp.message ?? stepUpMessage(c.scope) }, key, dest);
    if (r.ok) return reply(200, { ok: true, maskedTo: r.maskedTo, expiresInSec: r.expiresInSec, resendInSec: r.resendInSec });
    return reply(r.code === "not_sent" ? 502 : 429, { ok: false, error: r.error, code: r.code, ...(r.retryAfterSec ? { retryAfterSec: r.retryAfterSec } : {}) });
  }

  // verify
  const code = String(b.code ?? "").trim();
  if (!/^\d{6}$/.test(code)) return reply(400, { ok: false, error: "Type the six digits of the code." });
  const r = await verifyOtp(c.otp, key, code);
  if (!r.ok) return reply(400, { ok: false, error: r.error, ...(r.gone ? { gone: true } : {}) });
  return reply(200, { ok: true, verified: true, passMinutes: Math.round(ttlOf(c.scope) / 60) }, passCookie(c.scope, makePass(c.secret, c.scope, c.ticket, c.now), c.secure));
}
