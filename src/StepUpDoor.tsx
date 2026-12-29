"use client";

// src/StepUpDoor.tsx
//
// THE SCREEN OF THE STEP-UP DOOR, FOR ALL THREE APPS (the server half is src/stepUp.ts). Wrap a page that must not open on a sign-in alone:
//   <StepUpDoor endpoint="/api/step-up" scope="admin" opens="the admin pages" keptMinutes={15}> ...the page... </StepUpDoor>
// Until a one-time code is typed it shows ONLY the glass card (src/GlassyOtp.tsx): the page inside is not drawn at all, so it sends no request. Once open it is drawn; when the pass runs out (its own timer) or the server says the
// person is no longer authorised (it asks every 30 seconds and when the window comes back to the front), the card comes back over it and the page stays in place underneath, hidden, with whatever was typed in it.
// On a developer's machine the card asks each time where to send the code (the number on record, or the developer's own number); where a fixed administrator e-mail is set and the person has a SAIL e-mail, it asks between those two (his own SAIL e-mail first). The browser only says one word ("registered", "developer", "sail", "fixed"), never an address or a number.
// Nothing here protects anything: the SERVER refuses every request without the pass (guardStepUp).

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GlassyOtp, REVEAL_STEP_MS, type GlassyOtpStage } from "./GlassyOtp";

type Json = Record<string, unknown>;
type Gate = "checking" | "needed" | "open";
type Choice = { asked: boolean; registeredMasked: string | null; developerMasked: string | null; fixedMasked?: string | null; sailMasked?: string | null };
type SendWord = "registered" | "developer" | "sail" | "fixed";

const REQUEST_TIMEOUT_MS = 20_000;
const VERIFYING_MIN_MS = 700;
const RECHECK_MS = 30_000;

async function call(endpoint: string, payload: Json): Promise<{ ok: boolean; status: number; body: Json }> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), credentials: "same-origin", signal: ctl.signal });
    let body: Json = {};
    try { body = (await res.json()) as Json; } catch { body = {}; }
    return { ok: res.ok, status: res.status, body };
  } catch {
    return { ok: false, status: 0, body: { error: "The network did not answer. Please try again." } };
  } finally {
    clearTimeout(timer);
  }
}

// A HEAD START for the first look (my request, 2026-12-29: the "Confirm it is you" page of the Holiday Manager came late). The first look asks the server "{ op: status }" and the door says "Checking" until it answers. A place that KNOWS the door is about to be needed (the "+" of the
// People & Events calendar, for a person who may manage holidays) asks the same question a moment earlier with askStepUpAhead(); when the door then opens, its first look takes that answer instead of asking again, so the two e-mail choices are on screen at once. It is only a head start:
//  - the answer is used ONCE, and only for the FIRST look of a door; the looks every 30 seconds always ask the server;
//  - it is kept 60 seconds, then thrown away (a pass can run out, or be given in another window), and an answer that was not good (no network, refused) is never used: the door asks again;
//  - it only reads the status. It never sends a code: that stays the person's own press of "Send me a code".
const AHEAD_KEEP_MS = 60_000;
const AHEAD_AGAIN_MS = 20_000;
type Reply = { ok: boolean; status: number; body: Json };
const ahead = new Map<string, { at: number; reply: Promise<Reply> }>();
const aheadKey = (endpoint: string, scope: string) => `${endpoint}|${scope}`;

/** Ask the door's status now, to have it ready for a door that is about to open. Does nothing when an answer less than 20 seconds old is already on its way or here. */
export function askStepUpAhead(endpoint: string, scope: string, now: number = Date.now()): void {
  const k = aheadKey(endpoint, scope);
  const have = ahead.get(k);
  if (have && now - have.at < AHEAD_AGAIN_MS) return;
  ahead.set(k, { at: now, reply: call(endpoint, { op: "status", scope }) });
}

/** The answer asked ahead, once, if it is not older than 60 seconds and was good; otherwise nothing (and the door asks for itself). */
export async function takeStepUpAhead(endpoint: string, scope: string, now: number = Date.now()): Promise<Reply | null> {
  const k = aheadKey(endpoint, scope);
  const have = ahead.get(k);
  ahead.delete(k);
  if (!have || now - have.at > AHEAD_KEEP_MS) return null;
  const r = await have.reply;
  return r.ok ? r : null;
}

export interface StepUpDoorProps {
  /** The app's route of the door (it answers { op: "status" | "send" | "verify" }) */
  endpoint: string;
  /** The scope's name, sent with every call */
  scope: string;
  /** The first-stage words, and its foot line */
  sendText?: string;
  sendNote?: string;
  /** How long the pass lasts, said on the green card */
  keptMinutes?: number;
  children: React.ReactNode;
  /** For the tests only: draw this state without asking the server */
  initialGate?: Gate;
  initialChoice?: Choice;
}

/**
 * What a look at the server's status means for the door, given the state it is in. The look runs by itself every 30 seconds and whenever the window comes back to the front (a person goes to read the code in the mail or the terminal and returns), so it must never throw away a code screen that is waiting for its digits:
 *   "open"       the pass is good (or no code is required): show the page
 *   "lock"       the pass is not good and the door was not yet waiting for a code: show the send screen (the first look, or a pass that ran out while the page was open)
 *   "lock_error" the server refused (not signed in, not authorised, or the very first look failed): send screen with its message
 *   "keep"       leave everything as it is: no answer, a passing fault or limit, or "not yet passed" while the person is already typing the code
 */
export type DoorLook = "open" | "lock" | "lock_error" | "keep";
export function lookResult(gate: "checking" | "needed" | "open", r: { ok: boolean; status: number; required?: unknown; verified?: unknown }): DoorLook {
  if (!r.ok) {
    if (r.status === 0) return "keep";
    if (r.status === 401 || r.status === 403) return "lock_error";
    return gate === "checking" ? "lock_error" : "keep";
  }
  if (r.required === false || r.verified === true) return "open";
  return gate === "needed" ? "keep" : "lock";
}

export function StepUpDoor({ endpoint, scope, sendText, sendNote, keptMinutes = 15, children, initialGate, initialChoice }: StepUpDoorProps) {
  const [gate, setGate] = useState<Gate>(initialGate ?? "checking");
  const gateRef = useRef<Gate>(initialGate ?? "checking");
  const [everOpen, setEverOpen] = useState(initialGate === "open");
  const [choice, setChoice] = useState<Choice | null>(initialChoice ?? null);
  const [picked, setSendTo] = useState<SendWord | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [validMin, setValidMin] = useState(5);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false); // the code was accepted: the green card shows until Continue is pressed
  const [busy, setBusy] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [message, setMessage] = useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(null);
  const alive = useRef(true);
  const checking = useRef(false);
  const firstLook = useRef(true); // only the first look may use an answer asked ahead
  const green = useRef(false); // the green card is showing: a look at the server must not close it before Continue
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const lock = useCallback(() => { green.current = false; gateRef.current = "needed"; setGate("needed"); setVerified(false); setSentTo(null); setResendAt(null); setCode(""); }, []);
  const open = useCallback(() => { gateRef.current = "open"; setGate("open"); setEverOpen(true); }, []);

  /** Asks the server whether the pass is still good; `passLeftSec` times the next closing exactly. Returns the seconds left (0 = closed). */
  const check = useCallback(async (): Promise<number> => {
    const first = firstLook.current;
    firstLook.current = false;
    const r = (first ? await takeStepUpAhead(endpoint, scope) : null) ?? (await call(endpoint, { op: "status", scope }));
    if (!alive.current) return 0;
    const look = lookResult(gateRef.current, { ok: r.ok, status: r.status, required: r.body.required, verified: r.body.verified });
    if (look === "keep") return -1; // leave things as they are: a code screen waiting for its digits stays
    if (look === "lock_error") {
      lock();
      setMessage({ tone: "error", text: String(r.body.error ?? "This could not be checked just now. Please try again.") });
      return 0;
    }
    setChoice((r.body.choice as Choice) ?? null);
    const left = r.body.required === false ? 3600 : Number(r.body.passLeftSec ?? 0);
    if (look === "open") { if (!green.current) { gateRef.current = "open"; setGate("open"); setEverOpen(true); } return left; }
    lock();
    return 0;
  }, [endpoint, scope, lock]);

  // the first look, then a look every 30 seconds and when the window comes back to the front; and the exact moment the pass runs out
  useEffect(() => {
    if (initialGate) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const run = async () => {
      const left = await check();
      if (cancelled) return;
      if (left > 0) timer = setTimeout(() => { if (!cancelled) lock(); }, left * 1000);
    };
    void run();
    const every = setInterval(() => { if (timer) clearTimeout(timer); void run(); }, RECHECK_MS);
    const back = () => { if (document.visibilityState === "visible") { if (timer) clearTimeout(timer); void run(); } };
    document.addEventListener("visibilitychange", back);
    return () => { cancelled = true; if (timer) clearTimeout(timer); clearInterval(every); document.removeEventListener("visibilitychange", back); };
  }, [initialGate, check, lock]);

  /** The places the person may choose between, in the order shown (the first is already chosen): his own SAIL e-mail then the administrator's e-mail; or, on a developer's machine only, the number on record then the developer's number. */
  const options: Array<[SendWord, string]> = !choice?.asked ? [] : choice.sailMasked && choice.fixedMasked
    ? [["sail", `Your SAIL e-mail (${choice.sailMasked})`], ["fixed", `The admin's e-mail (${choice.fixedMasked})`]]
    : [["registered", `The number on record${choice.registeredMasked ? ` (${choice.registeredMasked})` : ""}`], ["developer", `The developer's own number (${choice.developerMasked ?? ""})`]];
  const sendTo: SendWord = options.some(([v]) => v === picked) ? (picked as SendWord) : (options[0]?.[0] ?? "registered");

  async function sendCode() {
    setBusy(true);
    const r = await call(endpoint, { op: "send", scope, ...(choice?.asked ? { to: sendTo } : {}) });
    if (!alive.current) return;
    setBusy(false);
    if (!r.ok) { if (r.status === 403) lock(); return setMessage({ tone: "error", text: String(r.body.error ?? "The code could not be sent just now. Please try again later.") }); }
    setSentTo(String(r.body.maskedTo ?? "you"));
    setValidMin(Math.max(1, Math.round(Number(r.body.expiresInSec ?? 300) / 60)));
    setResendAt(Date.now() + Math.max(1, Number(r.body.resendInSec ?? 60)) * 1000);
    setCode("");
    setMessage(null);
  }
  /** The check starts by itself at the last digit (and by Enter or the button); one check at a time. */
  async function verifyCode(digits: string = code) {
    if (digits.length !== 6 || checking.current) return;
    checking.current = true;
    setBusy(true);
    const startedAt = Date.now();
    try {
      const r = await call(endpoint, { op: "verify", scope, code: digits });
      if (!alive.current) return;
      if (!r.ok) {
        if (r.body.gone) { setSentTo(null); setResendAt(null); }
        setCode("");
        setShakeKey((k) => k + 1);
        return setMessage({ tone: "error", text: String(r.body.error ?? "The code could not be checked just now. Please try again.") });
      }
      // the card shows "Verifying…" for a moment even when the answer is quick (as in its design), then plays its finale
      const rest = VERIFYING_MIN_MS - (Date.now() - startedAt);
      if (rest > 0) await new Promise((res) => setTimeout(res, rest));
      if (!alive.current) return;
      setMessage(null); // the digits stay in the boxes: the card's finale plays on them
      green.current = true;
      setVerified(true); // the green card; Continue opens the page (the server has already given this browser its pass)
    } finally {
      checking.current = false;
      if (alive.current) setBusy(false);
    }
  }
  // A whole code arriving at once (paste, "fill from message") is shown digit by digit by the card (GlassyOtp), so the check waits until that sweep has played; typed one digit at a time it starts at once.
  const codeNow = useRef("");
  useEffect(() => { codeNow.current = code; }, [code]); // the screen cleared it (wrong code, new code, locked): the next typing starts from nothing
  const typeCode = (v: string) => {
    const jump = v.length - codeNow.current.length;
    codeNow.current = v;
    setCode(v);
    if (v.length !== 6) return;
    if (jump <= 1) { void verifyCode(v); return; }
    setTimeout(() => { if (alive.current && codeNow.current === v) void verifyCode(v); }, jump * REVEAL_STEP_MS + 350);
  };
  const goOn = () => { green.current = false; setVerified(false); setSentTo(null); setResendAt(null); setCode(""); open(); };

  const door = gate === "needed";
  return (
    <>
      {gate === "checking" && !everOpen && <p className="py-6 text-center text-sm text-slate-500" role="status">Checking</p>}
      {door && (
        <GlassyOtp
          stage={(verified ? "verified" : sentTo ? "code" : "send") as GlassyOtpStage}
          value={code}
          onChange={typeCode}
          maskedTo={sentTo}
          validMinutes={validMin}
          keptMinutes={keptMinutes}
          sendText={sendText}
          sendNote={sendNote ?? (choice?.fixedMasked && !choice.asked ? `The code is sent to ${choice.fixedMasked}` : undefined)}
          busy={busy}
          message={message}
          shakeKey={shakeKey}
          resendAt={resendAt}
          onSend={() => void sendCode()}
          onResend={() => void sendCode()}
          onVerify={() => void verifyCode()}
          onContinue={goOn}
          sendExtras={choice?.asked ? (
            <fieldset className="space-y-1.5 text-left" data-stepup-sendto="true">
              <legend className="mb-1 text-xs font-semibold" style={{ color: "rgb(203 220 240 / 0.75)" }}>{choice.sailMasked && choice.fixedMasked ? "Send the code to" : "Send the code to (a developer's machine only)"}</legend>
              <div className="flex flex-col gap-2">
                {options.map(([v, label]) => (
                  <label key={v} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${sendTo === v ? "border-sky-400/70 bg-sky-400/15 text-white" : "border-white/10 bg-white/5 text-slate-300 hover:border-sky-400/40"}`}>
                    <input type="radio" name={`stepup-sendto-${scope}`} value={v} checked={sendTo === v} onChange={() => setSendTo(v)} className="accent-sky-400" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : undefined}
        />
      )}
      {/* The page is drawn only after the first opening, and when the door closes again it stays where it is, hidden, so nothing typed in it is lost. */}
      {everOpen && <div hidden={gate !== "open"}>{children}</div>}
    </>
  );
}
