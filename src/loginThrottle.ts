// src/loginThrottle.ts   (dsp-shared, used by the Intranet, ESS and IMS sign-in)
//
// THE ONE RULE FOR WRONG PASSWORDS. A key with too many wrong tries in 15 minutes is refused BEFORE any password work (so guessing cannot go on, and a refused try costs no bcrypt time).
// Three keys: one ticket from one address (a person mistyping his own password: 6), one address (a script trying many tickets: 30), one ticket from anywhere (many addresses at one account: 40).
// A correct password clears the first. The tables live in one server copy (see rateLimit.ts for what that can and cannot do).
// Exports: LOGIN_WINDOW_MS, makeLoginLocks, createLoginThrottle, callerAddress. Pure (no I/O); tested by loginThrottle.selftest.ts.

import { createFailureLock } from "./rateLimit";

export const LOGIN_WINDOW_MS = 15 * 60_000;

type Lock = ReturnType<typeof createFailureLock>;
export interface LoginLocks { pair: Lock; ip: Lock; ticket: Lock }

/** Makes the three lock tables. A test makes its own so it starts clean. */
export function makeLoginLocks(): LoginLocks {
  return {
    pair: createFailureLock({ max: 6, windowMs: LOGIN_WINDOW_MS }),
    ip: createFailureLock({ max: 30, windowMs: LOGIN_WINDOW_MS }),
    ticket: createFailureLock({ max: 40, windowMs: LOGIN_WINDOW_MS }),
  };
}

/** The caller's address from the headers NextAuth hands to `authorize` (a plain object, names in lower case), else "unknown". Vercel puts the real client first in x-forwarded-for and overwrites what the caller sent. */
export function callerAddress(headers: unknown): string {
  const pick = (name: string): string => {
    const v = (headers as Record<string, unknown> | undefined)?.[name];
    return Array.isArray(v) ? String(v[0] ?? "") : typeof v === "string" ? v : "";
  };
  return (pick("x-forwarded-for").split(",")[0] || pick("x-real-ip")).trim() || "unknown";
}

export function createLoginThrottle(locks: LoginLocks = makeLoginLocks()) {
  const pairOf = (ticketNo: string, ip: string) => `${ticketNo}|${ip}`;
  return {
    /** True when this ticket or this address has too many wrong tries: refuse without checking the password. */
    blocked(ticketNo: string, ip: string): boolean {
      return !locks.pair.blocked(pairOf(ticketNo, ip)).ok || !locks.ip.blocked(ip).ok || !locks.ticket.blocked(ticketNo).ok;
    },
    /** One wrong try. */
    fail(ticketNo: string, ip: string): void {
      locks.pair.fail(pairOf(ticketNo, ip)); locks.ip.fail(ip); locks.ticket.fail(ticketNo);
    },
    /** A correct password clears the ticket-from-this-address count (the address and ticket counts run out by themselves). */
    succeed(ticketNo: string, ip: string): void {
      locks.pair.reset(pairOf(ticketNo, ip));
    },
  };
}
