// src/oneTimeCode.ts
//
// THE ONE-TIME CODE, FOR ALL THREE APPS (written once here; the intranet's password change and every step-up door use it, and IMS and ESS can the day they need a code).
// Pure: the clock, the random digits, the store, the sender and the limit are handed in by the app, so every rule is tested without a phone.
//   a code is 6 digits, valid 5 minutes, kept only as a keyed hash (HMAC with the server secret and the key), tried at most 5 times, used once, one live code per key;
//   a new code cannot be asked for within 60 seconds of the last, and at most 3 an hour;
//   the code goes only to the destination of the SIGNED-IN person's own record: the screen can never name where it goes.
// Also here: where a code goes (Destination, destinationFor, maskDestination) and the senders (the console for a developer's machine, one web address for any SMS gateway, e-mail through Resend to one fixed address, "not set up" otherwise).
// Not here: the table that keeps the codes (each app writes its own OtpStore) and the person's record (each app reads its own).

export type Channel = "sms" | "email";
export interface Destination { channel: Channel; to: string }

/** Says where this person's code would go: his mobile number (ten digits or more), else his e-mail, else nowhere */
export function destinationFor(p: { mobile?: string | null; email?: string | null }): Destination | null {
  const digits = String(p.mobile ?? "").replace(/\D/g, "");
  if (digits.length >= 10) return { channel: "sms", to: digits.slice(-10) };
  const email = String(p.email ?? "").trim();
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { channel: "email", to: email };
  return null;
}

/** I let the screen say only this about the destination: "XXXXXX1234", "a•••@sail.in" */
export function maskDestination(d: Destination): string {
  if (d.channel === "sms") return `XXXXXX${d.to.slice(-4)}`;
  const at = d.to.indexOf("@");
  return `${d.to[0]}•••${d.to.slice(at)}`;
}

export const OTP_TTL_SEC = 300;
export const OTP_MAX_TRIES = 5;
export const OTP_RESEND_SEC = 60;
export const OTP_MAX_PER_HOUR = 3;

export interface OtpRow { codeHash: string; expiresAt: number; tries: number; sentAt: number }
export interface OtpStore {
  get(key: string): Promise<OtpRow | null>;
  put(key: string, row: OtpRow & { channel: string; sentTo: string }): Promise<void>;
  setTries(key: string, tries: number): Promise<void>;
  clear(key: string): Promise<void>;
  /** Counts how many codes were sent under this key in the last hour */
  sentInLastHour(key: string, now: number): Promise<number>;
}
export interface OtpSender { send(d: Destination, message: string): Promise<void> }
export interface OtpDeps {
  now: () => number;
  /** Gives six decimal digits, from a cryptographic source */
  digits: () => string;
  /** Returns a keyed hash of (key, code) */
  hash: (key: string, code: string) => string;
  store: OtpStore;
  sender: OtpSender;
  /** The words of the message for a code; each use says what the code is for */
  message?: (code: string) => string;
  /** Codes allowed per hour for one key. Left out = OTP_MAX_PER_HOUR (3), which is what production uses; an app may raise it on a developer's machine only, where every test asks for a code. */
  maxPerHour?: number;
}

export type SendResult =
  | { ok: true; maskedTo: string; expiresInSec: number; resendInSec: number }
  | { ok: false; code: "too_soon" | "too_many" | "not_sent"; error: string; retryAfterSec?: number };

export const defaultOtpMessage = (code: string): string => `${code} is your one-time code. It is valid for ${OTP_TTL_SEC / 60} minutes. Do not tell it to anybody.`;

export async function sendOtp(d: OtpDeps, key: string, dest: Destination): Promise<SendResult> {
  const now = d.now();
  const last = await d.store.get(key);
  if (last && now - last.sentAt < OTP_RESEND_SEC * 1000) {
    const wait = Math.ceil((OTP_RESEND_SEC * 1000 - (now - last.sentAt)) / 1000);
    return { ok: false, code: "too_soon", error: `A code was sent a moment ago. You can ask for another in ${wait} seconds.`, retryAfterSec: wait };
  }
  if ((await d.store.sentInLastHour(key, now)) >= (d.maxPerHour ?? OTP_MAX_PER_HOUR)) return { ok: false, code: "too_many", error: "Too many codes were asked for in the last hour. Please try again later.", retryAfterSec: 600 };
  const code = d.digits();
  // I store it BEFORE it is sent, and remove it again if the sending fails, so there is no live code the person never received
  await d.store.put(key, { codeHash: d.hash(key, code), expiresAt: now + OTP_TTL_SEC * 1000, tries: 0, sentAt: now, channel: dest.channel, sentTo: maskDestination(dest) });
  try {
    await d.sender.send(dest, (d.message ?? defaultOtpMessage)(code));
  } catch (e) {
    // The screen only says "could not be sent"; the reason (never the code, the key or the address: the senders' messages carry only a status or a fixed sentence) goes to the server's log, where the app's error log picks it up.
    console.error("[otp] the code could not be sent:", e instanceof Error ? e.message.slice(0, 200) : "unknown");
    await d.store.clear(key);
    return { ok: false, code: "not_sent", error: "The code could not be sent just now. Please try again later." };
  }
  return { ok: true, maskedTo: maskDestination(dest), expiresInSec: OTP_TTL_SEC, resendInSec: OTP_RESEND_SEC };
}

export type VerifyResult = { ok: true } | { ok: false; error: string; gone?: boolean };

export async function verifyOtp(d: OtpDeps, key: string, code: string): Promise<VerifyResult> {
  const row = await d.store.get(key);
  if (!row) return { ok: false, error: "Ask for a code first: none is waiting for you.", gone: true };
  if (d.now() > row.expiresAt) { await d.store.clear(key); return { ok: false, error: "The code has expired. Please ask for a new one.", gone: true }; }
  if (row.tries >= OTP_MAX_TRIES) { await d.store.clear(key); return { ok: false, error: "Too many wrong codes. Please ask for a new one.", gone: true }; }
  const typed = d.hash(key, String(code).trim());
  if (typed.length !== row.codeHash.length || !sameText(typed, row.codeHash)) {
    const tries = row.tries + 1;
    if (tries >= OTP_MAX_TRIES) { await d.store.clear(key); return { ok: false, error: "Too many wrong codes. Please ask for a new one.", gone: true }; }
    await d.store.setTries(key, tries);
    return { ok: false, error: `The code is not correct. ${OTP_MAX_TRIES - tries} ${OTP_MAX_TRIES - tries === 1 ? "try" : "tries"} left.` };
  }
  await d.store.clear(key); // used once
  return { ok: true };
}

/** I compare equal-length text without stopping at the first difference */
function sameText(a: string, b: string): boolean {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---- the senders ----
export class OtpNotConfigured extends Error {
  constructor() { super("No gateway is set up to send one-time codes."); this.name = "OtpNotConfigured"; }
}
export const notConfiguredSender: OtpSender = { async send() { throw new OtpNotConfigured(); } };
/** For a developer's own machine only: prints the code in the server's console */
export const consoleSender: OtpSender = { async send(d: Destination, message: string) { console.info(`[otp:dev] to ${d.channel}:${d.to} -> ${message}`); } };

/**
 * A gateway that is called with one web address: OTP_SMS_URL, as the provider's dashboard gives it, with {to} (the ten-digit mobile number) and {message} (the text) where they belong, for example
 *   https://provider.example/send?key=SECRET&number={to}&text={message}
 * Both are URL-encoded here. A provider that wants the key in a header instead: OTP_SMS_AUTH_HEADER="Authorization: Bearer SECRET". The web address and the key live in the host's environment, never in a file of the project, and are never written to a log.
 * SMS only. A reply that is not 2xx, or no reply in 8 seconds, is a failed send.
 */
export function httpSmsSender(url: string, authHeader: string | undefined, doFetch: typeof fetch = fetch): OtpSender {
  return {
    async send(d: Destination, message: string) {
      if (d.channel !== "sms") throw new Error("This gateway sends SMS only.");
      const target = url.replace("{to}", encodeURIComponent(d.to)).replace("{message}", encodeURIComponent(message));
      const headers: Record<string, string> = {};
      const at = (authHeader ?? "").indexOf(":");
      if (at > 0) headers[authHeader!.slice(0, at).trim()] = authHeader!.slice(at + 1).trim();
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 8000);
      try {
        const res = await doFetch(target, { method: "GET", headers, signal: ctl.signal, redirect: "error" });
        if (!res.ok) throw new Error(`The SMS gateway answered ${res.status}.`);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * E-mail through Resend (https://resend.com): one web call with the key in a header. It sends ONLY to `onlyTo`, the one address the owner fixed in the environment (and, when `alsoDomain` is given, to an address of that one domain, SAIL's: the signed-in person's own box, named by the server from his record), and refuses every other address (so a code can never be mailed to another person's box by mistake).
 * With no domain of one's own, Resend's test sender ("onboarding@resend.dev") delivers only to the address the Resend account was opened with: use that address as `onlyTo`.
 * The key lives in the host's environment, never in a file of the project, and is never written to a log. A reply that is not 2xx, or no reply in 8 seconds, is a failed send.
 */
export function resendEmailSender(apiKey: string, from: string, onlyTo: string, doFetch: typeof fetch = fetch, alsoDomain?: string): OtpSender {
  const domain = (alsoDomain ?? "").trim().toLowerCase().replace(/^@/, "");
  return {
    async send(d: Destination, message: string) {
      if (d.channel !== "email") throw new Error("This gateway sends e-mail only.");
      const to = d.to.trim().toLowerCase();
      if (to !== onlyTo.trim().toLowerCase() && !(domain && to.endsWith(`@${domain}`))) throw new Error("This sender mails only the fixed address (and the one mail domain it was told).");
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 8000);
      try {
        const res = await doFetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from, to: [d.to], subject: "Your one-time code", text: message }),
          signal: ctl.signal,
          redirect: "error",
        });
        if (!res.ok) throw new Error(`The e-mail service answered ${res.status}.`);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/** Sends by the destination's channel: e-mail to `byEmail`, everything else to `rest`. */
export function routedSender(rest: OtpSender, byEmail: OtpSender): OtpSender {
  return { send: (d, message) => (d.channel === "email" ? byEmail : rest).send(d, message) };
}

const EMAIL_SHAPE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function senderFromEnv(env: { PASSWORD_OTP_DEV_ECHO?: string; NODE_ENV?: string; OTP_SMS_URL?: string; OTP_SMS_AUTH_HEADER?: string; OTP_EMAIL_RESEND_KEY?: string; OTP_EMAIL_FROM?: string; OTP_EMAIL_TO?: string }): OtpSender {
  const dev = /^(true|1|yes|on)$/i.test((env.PASSWORD_OTP_DEV_ECHO ?? "").trim()) && env.NODE_ENV !== "production";
  const url = (env.OTP_SMS_URL ?? "").trim();
  const sms: OtpSender = dev ? consoleSender : /^https:\/\/[^\s]+$/.test(url) && url.includes("{to}") && url.includes("{message}") ? httpSmsSender(url, env.OTP_SMS_AUTH_HEADER) : notConfiguredSender;
  const key = (env.OTP_EMAIL_RESEND_KEY ?? "").trim();
  const to = (env.OTP_EMAIL_TO ?? "").trim();
  if (key && EMAIL_SHAPE.test(to)) return routedSender(sms, resendEmailSender(key, (env.OTP_EMAIL_FROM ?? "").trim() || "DSP Intranet <onboarding@resend.dev>", to, fetch, "sail.in"));
  return sms;
}
