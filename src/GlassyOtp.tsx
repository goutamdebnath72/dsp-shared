"use client";

// dsp-shared/src/GlassyOtp.tsx
//
// THE GLASSY CODE CARD: the look of the "Glassy OTP" the owner chose (dark swirl, a glass card with two cut corners, a phone tile, glowing digit boxes, a Verify button that fills as the digits come, a resend timer, and a green "Verified Successfully" end).
// ONE CARD FOR ALL THREE APPS (IMS, ESS, intranet): the app imports the stylesheet once (dsp-shared/otpCard.css) and draws <GlassyOtp/>. It draws and asks nothing by itself: the page that uses it owns the work (sending the code, checking it) and tells it the stage. Stages: "send" (first press), "code" (type the digits; the check starts by itself at the last digit), "verified" (green, Continue).
// One real text field sits over the boxes (transparent): paste, the phone's "fill from message", Backspace and the number keypad all work as in any field, and the boxes only show what it holds.
// Every size is rem (or a share of the box); the look itself is in otpCard.css (.gotp-*). Motion stops for a person who asked their system for less motion.

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, Lock, Send, ShieldCheck, Smartphone } from "lucide-react";

export type GlassyOtpStage = "send" | "code" | "verified";
export type GlassyOtpMessage = { tone: "ok" | "warn" | "error"; text: string };

type Props = {
  stage: GlassyOtpStage;
  /** how many digits (the server's code is six) */
  length?: number;
  value: string;
  onChange: (digits: string) => void;
  /** where the code went, already masked (the card never sees a full number) */
  maskedTo: string | null;
  validMinutes?: number;
  /** how long the thing stays open after the code is accepted; leave out when it does not apply */
  keptMinutes?: number;
  /** the words of the first stage and its foot line (the defaults are neutral; an app puts its own meaning here) */
  sendText?: string;
  sendNote?: string;
  /** a request is running */
  busy: boolean;
  message: GlassyOtpMessage | null;
  /** change it to shake the boxes again (a wrong code) */
  shakeKey: number;
  /** when the next code may be asked for (epoch ms), null = not sent yet */
  resendAt: number | null;
  onSend: () => void;
  onResend: () => void;
  onVerify: () => void;
  onContinue: () => void;
  /** the question "to which number?" of a developer's machine, drawn between the text and the button of the first stage */
  sendExtras?: React.ReactNode;
};

/** One digit of a pasted (or auto-filled) code lights up this often, so a whole code arriving at once still plays the same sweep as typing it: the boxes glow one by one and the Verify button fills with them. */
export const REVEAL_STEP_MS = 110;
/** How many digits to show next. Typing one digit at a time shows it at once; a jump of two or more (paste, "fill from message") is shown one digit per step; a shorter value (Backspace, cleared after a wrong code) shows at once. */
export function nextShown(shown: number, target: number): number {
  if (target <= shown) return target;
  return target - shown <= 1 ? target : shown + 1;
}

function useSecondsLeft(until: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until == null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [until]);
  return until == null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** The finale after the last digit is accepted, in milliseconds (the card sets data-fin 1..4 as each part starts): 1 a light runs clockwise round every box, 2 the boxes slide together at the centre, 3 a green box with sparks takes their place, 4 the tick draws with ripples and the green corners, then the green screen takes over. */
export const FINALE_MS = { light: 520, merge: 360, core: 380, tick: 750 } as const;

const SPARKS = Array.from({ length: 12 }, (_, k) => k);

export function GlassyOtp({ stage, length = 6, value, onChange, maskedTo, validMinutes = 5, keptMinutes, sendText = "A one-time code is sent to you first.", sendNote, busy, message, shakeKey, resendAt, onSend, onResend, onVerify, onContinue, sendExtras }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const goOn = useRef<HTMLButtonElement>(null);
  const [focused, setFocused] = useState(false);
  const left = useSecondsLeft(resendAt);
  // how many digits the boxes and the button show: follows the value one at a time (see nextShown)
  const [shown, setShown] = useState(value.length);
  useEffect(() => {
    const next = nextShown(shown, value.length);
    if (next === shown) return;
    if (next === value.length) { setShown(next); return; }
    const t = setTimeout(() => setShown(next), REVEAL_STEP_MS);
    return () => clearTimeout(t);
  }, [value.length, shown]);
  const revealing = shown < value.length;

  // THE SCREEN SHOWN (`view`) follows `stage`, except that the way from the code screen to the green one is a short film (the finale, `fin` 1..4) played on the code screen before the green one is drawn;
  // `intro` is the opening (corner pieces to the centre and back), played once when the digit boxes appear; `arrived` says the green screen came through the finale, so its words come out of a blur
  const [view, setView] = useState<GlassyOtpStage>(stage);
  const [fin, setFin] = useState(0);
  const [intro, setIntro] = useState(stage === "code");
  const [arrived, setArrived] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopFilm = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => stopFilm, []);
  useEffect(() => {
    if (stage === view && timers.current.length === 0) return;
    const calm = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (stage === "verified" && view === "code" && !calm) {
      if (timers.current.length > 0) return; // the film is already running
      const at = [0, FINALE_MS.light, FINALE_MS.light + FINALE_MS.merge, FINALE_MS.light + FINALE_MS.merge + FINALE_MS.core];
      timers.current = [
        setTimeout(() => setFin(1), at[0]),
        setTimeout(() => setFin(2), at[1]),
        setTimeout(() => setFin(3), at[2]),
        setTimeout(() => setFin(4), at[3]),
        setTimeout(() => { timers.current = []; setView("verified"); setIntro(false); setArrived(true); setFin(0); }, at[3] + FINALE_MS.tick),
      ];
      return;
    }
    // any other change of stage (also one that interrupts the film, e.g. the door locks again) is shown at once
    stopFilm();
    if (stage !== view) { setView(stage); setIntro(stage === "code"); setArrived(false); }
    setFin(0);
  }, [stage, view]);
  const finale = fin > 0;
  const verifying = view === "code" && busy && value.length === length && !finale;
  const ok = view === "verified";

  // the cursor goes to the boxes when the code stage opens, and to Continue when the page is confirmed
  useEffect(() => { if (view === "code") input.current?.focus(); }, [view]);
  useEffect(() => { if (ok) goOn.current?.focus(); }, [ok]);
  // the typing always happens at the end: a click on a box in the middle must not put the cursor there
  const toEnd = () => { const el = input.current; if (el) el.setSelectionRange(el.value.length, el.value.length); };

  const title = ok ? (<>Verified <em className="gotp-grad gotp-grad--ok">Successfully</em></>) : view === "code" ? (<>Verify Your <em className="gotp-grad">Identity</em></>) : (<>Confirm It Is <em className="gotp-grad">You</em></>);
  const sub = ok
    ? `Your identity has been confirmed.${keptMinutes ? ` It stays confirmed for ${keptMinutes} minutes.` : ""}`
    : view === "code"
      ? `Enter the ${length}-digit code sent to ${maskedTo || "you"}. It is valid for ${validMinutes} minutes and verifies by itself once entered.`
      : sendText;
  // the old words blur away as the tick completes; the new ones come out of a blur
  const words = fin >= 4 ? "gotp-blur-out" : arrived ? "gotp-blur-in" : "";

  return (
    <div className={`gotp ${ok ? "gotp--ok" : ""}`} data-stepup-door="true" data-stage={view} data-fin={fin}>
      <div className="gotp-stage">
        <div className={`gotp-wrap ${intro ? "gotp-intro" : ""}`}>
          {intro && <span className="gotp-orb" aria-hidden="true" />}
          <span className="gotp-tab gotp-tab--tl" aria-hidden="true" />
          <span className="gotp-tab gotp-tab--br" aria-hidden="true" />
          <div className="gotp-edge">
            <div className="gotp-card">
              <div className={`gotp-icon ${words}`} aria-hidden="true">
                {ok ? <ShieldCheck className="h-[1.25rem] w-[1.25rem]" /> : <Smartphone className="h-[1.25rem] w-[1.25rem]" />}
                {!ok && <span className="gotp-icon__dot" />}
              </div>
              <h3 className={`gotp-title ${words}`}>{title}</h3>
              <p className={`gotp-sub ${words}`}>{sub}</p>

              {view === "send" && (
                <div className="gotp-body">
                  {sendExtras}
                  <button type="button" className="gotp-btn" disabled={busy} onClick={onSend}>
                    {busy ? <Loader2 className="gotp-spin h-[1rem] w-[1rem]" aria-hidden="true" /> : <Send className="h-[1rem] w-[1rem]" aria-hidden="true" />}
                    <span>{busy ? "Sending" : "Send me a code"}</span>
                  </button>
                </div>
              )}

              {view === "code" && (
                <div className="gotp-body">
                  <div className="gotp-well">
                    <div className="gotp-boxes">
                      <div key={shakeKey} className={`gotp-row ${shakeKey > 0 ? "gotp-shake" : ""}`}>
                      {Array.from({ length }, (_, i) => {
                        const ch = i < shown ? value[i] : undefined;
                        const active = focused && !verifying && !finale && i === Math.min(shown, length - 1);
                        return (
                          <span key={i} className={`gotp-box ${ch ? "is-filled" : ""} ${active ? "is-active" : ""} ${message?.tone === "error" ? "is-wrong" : ""}`} data-box="true" style={{ "--i": i, "--mid": (length - 1) / 2 } as React.CSSProperties}>
                            {ch ? <span className="gotp-digit">{ch}</span> : active ? <span className="gotp-caret" /> : null}
                          </span>
                        );
                      })}
                      </div>
                      <input
                        ref={input}
                        id="ims-access-code"
                        className="gotp-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={length}
                        value={value}
                        disabled={verifying || revealing || finale}
                        aria-label={`The ${length}-digit code sent to ${maskedTo || "you"}`}
                        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
                        onFocus={() => { setFocused(true); toEnd(); }}
                        onBlur={() => setFocused(false)}
                        onClick={toEnd}
                        onSelect={toEnd}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (value.length === length) onVerify(); } }}
                      />
                    </div>
                    {fin >= 3 && (
                      <>
                        <span className="gotp-core" aria-hidden="true">
                          <span className="gotp-check">
                            {fin >= 4 && <svg viewBox="0 0 24 24" className="h-[1.5rem] w-[1.5rem]" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path className="gotp-check__path" d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                          </span>
                          {SPARKS.map((k) => <span key={k} className="gotp-spark" style={{ "--a": `${k * 30}deg`, "--k": k % 6 } as React.CSSProperties} />)}
                        </span>
                        {fin >= 4 && [0, 1, 2].map((k) => <span key={k} className="gotp-ripple" aria-hidden="true" style={{ "--k": k } as React.CSSProperties} />)}
                      </>
                    )}
                  </div>
                  {finale ? (
                    <button type="button" className="gotp-btn gotp-btn--track is-working" disabled>
                      <span className="gotp-fill" aria-hidden="true" />
                      <span className="gotp-btn__label">
                        {fin <= 2 ? <><Loader2 className="gotp-spin h-[1rem] w-[1rem]" aria-hidden="true" /><span>Verifying…</span></> : fin === 3 ? <ArrowRight className="h-[1rem] w-[1rem]" style={{ visibility: "hidden" }} aria-hidden="true" /> : <><span>Continue</span><ArrowRight className="h-[1rem] w-[1rem]" aria-hidden="true" /></>}
                      </span>
                    </button>
                  ) : (
                    <button type="button" className={`gotp-btn gotp-btn--track ${verifying ? "is-working" : ""}`} disabled={busy || revealing || value.length !== length} onClick={onVerify}>
                      <span className="gotp-fill" style={{ width: `${Math.min(100, Math.round((shown / length) * 1000) / 10)}%` }} aria-hidden="true" />
                      <span className="gotp-btn__label">
                        {verifying ? <><Loader2 className="gotp-spin h-[1rem] w-[1rem]" aria-hidden="true" /><span>Verifying…</span></> : <><span>Verify Code</span><span className="gotp-chip">{shown}/{length}</span></>}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {ok && (
                <div className="gotp-body">
                  <div className={`gotp-done ${arrived ? "gotp-done--settled" : ""}`} aria-hidden="true">
                    {!arrived && <span className="gotp-ring gotp-ring--1" />}
                    {!arrived && <span className="gotp-ring gotp-ring--2" />}
                    <span className="gotp-check">
                      <svg viewBox="0 0 24 24" className="h-[1.5rem] w-[1.5rem]" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path className="gotp-check__path" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                    </span>
                  </div>
                  <button ref={goOn} type="button" className="gotp-btn" onClick={onContinue}><span>Continue</span><ArrowRight className="h-[1rem] w-[1rem]" aria-hidden="true" /></button>
                </div>
              )}

              {message && !ok && !finale && <p role={message.tone === "error" ? "alert" : "status"} className={`gotp-msg gotp-msg--${message.tone}`}>{message.text}</p>}

              <p className={`gotp-foot ${words}`}>
                {view === "code" ? (
                  left > 0 ? <>Didn&apos;t receive the code? <span className="gotp-foot__dim">Resend in</span> <b>{clock(left)}</b></> : <>Didn&apos;t receive the code? <button type="button" className="gotp-link" disabled={busy || finale} onClick={onResend}>Resend</button></>
                ) : (
                  (ok ? keptMinutes : sendNote) ? <><Lock className="h-[0.8rem] w-[0.8rem]" aria-hidden="true" /> {ok ? `Open for ${keptMinutes} minutes` : sendNote}</> : null
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
