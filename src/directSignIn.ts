// src/directSignIn.ts   (dsp-shared)
//
// Signs in with a ticket number and a password through NextAuth's own endpoints, with NO waiting in front of the password check.
// next-auth/react's signIn() asks four things one after the other before and after the check: the list of sign-in methods (/api/auth/providers), the CSRF token (/api/auth/csrf), the check itself (/api/auth/callback/credentials) and the session again (/api/auth/session).
// Here the CSRF token is fetched as soon as the page opens (warmSignIn), so the click sends only the check; the session is read by whoever needs it (IMS's page asks for it after success). Same endpoints, same cookies, same answers: only the order and the waiting differ.
// If the token turns out to be stale (NextAuth answers with `?csrf=true` when the token and the cookie do not match: the cookie was cleared or replaced meanwhile) a fresh one is fetched and the check is sent once more; that answer means the check never ran, so no wrong try is counted twice.
// NextAuth gives out a new CSRF cookie to EVERY request that arrives without one, so two requests racing on a first visit (this one and IMS's session check) leave the cookie of whichever answered last, and the token held here may belong to the other one. That is why warmSignIn() asks once more
// a moment later, when the race is over (the cookie is then the one the server knows and the same token comes back), and why a click before that is still safe (the retry above).
// This is the ONE copy for IMS and ESS (they used to keep two identical files). Used by: the two sign-in pages.
// Exports: warmSignIn(), signInWithCredentials(fields) -> { ok, error }, announceSignIn().

const AUTH = "/api/auth";

let csrf: Promise<string | null> | null = null;

function fetchCsrf(): Promise<string | null> {
  return fetch(`${AUTH}/csrf`, { credentials: "same-origin", cache: "no-store" })
    .then((res) => (res.ok ? res.json() : null))
    .then((body: { csrfToken?: unknown } | null) => (typeof body?.csrfToken === "string" ? body.csrfToken : null))
    .catch(() => null);
}

function csrfToken(): Promise<string | null> {
  csrf ??= fetchCsrf().then((token) => {
    if (!token) csrf = null; // try again at the next call
    return token;
  });
  return csrf;
}

/** How long after the first fetch the token is asked for once more (see the top of this file). */
const SETTLE_MS = 1500;
let settling = false;

/** Starts fetching the CSRF token (and wakes the sign-in route) while the person is still typing. Safe to call any number of times. */
export function warmSignIn(): void {
  void csrfToken();
  if (settling) return;
  settling = true;
  window.setTimeout(() => {
    void fetchCsrf().then((token) => {
      if (token) csrf = Promise.resolve(token);
    });
  }, SETTLE_MS);
}

export interface DirectSignInResult {
  /** The check passed and the session cookie is set. */
  ok: boolean;
  /** NextAuth's error name (CredentialsSignin for a wrong ticket or password), or null. */
  error: string | null;
}

async function send(fields: Record<string, string>, token: string): Promise<DirectSignInResult> {
  const res = await fetch(`${AUTH}/callback/credentials`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...fields, csrfToken: token, callbackUrl: window.location.href, json: "true" }),
  });
  const body = (await res.json().catch(() => null)) as { url?: unknown } | null;
  const url = typeof body?.url === "string" ? body.url : "";
  const params = url ? new URL(url, window.location.href).searchParams : null;
  const error = params?.get("error") ?? (params?.get("csrf") === "true" ? "MissingCSRF" : null);
  return { ok: res.ok && !error, error: error ?? (res.ok ? null : "SignInFailed") };
}

/** Sends the check. `fields` are the credentials provider's fields (ticketNo, password). Throws only when the network is down. */
export async function signInWithCredentials(fields: Record<string, string>): Promise<DirectSignInResult> {
  let token = await csrfToken();
  if (!token) {
    csrf = null;
    token = await csrfToken();
    if (!token) return { ok: false, error: "SignInFailed" };
  }
  const first = await send(fields, token);
  if (first.error !== "MissingCSRF") return first;
  csrf = null;
  const fresh = await csrfToken();
  return fresh ? send(fields, fresh) : first;
}

const MESSAGE_KEY = "nextauth.message"; // the key next-auth/react writes to localStorage, and listens to, to tell the tabs of one browser that the session changed

/** Tells the SessionProvider(s) of next-auth/react (this page and every other open tab) that a sign-in has just happened, so they fetch the session. signIn() used to do that for us; the provider's own `update()` does NOT (it does nothing while the page thinks nobody is signed in).
 *  Other tabs hear it through the localStorage write; the tab that writes never receives its own "storage" event, so the same message is sent to this page by hand. Only for a page with a SessionProvider (IMS); ESS reads the session on the server and does not need it. */
export function announceSignIn(): void {
  const message = JSON.stringify({ event: "session", data: { trigger: "getSession" }, timestamp: Math.floor((performance.timeOrigin + performance.now()) / 1000) });
  try {
    window.localStorage.setItem(MESSAGE_KEY, message);
  } catch {
    // storage is blocked: the other tabs learn of it at their next check
  }
  window.dispatchEvent(new StorageEvent("storage", { key: MESSAGE_KEY, newValue: message }));
}
