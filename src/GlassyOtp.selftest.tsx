// src/GlassyOtp.selftest.tsx
// Run: npx tsx src/GlassyOtp.selftest.tsx
// The glassy code card as it is drawn in each stage. The typing, the timer and the requests are the browser's; the server's rules are tested in each app.

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { FINALE_MS, nextShown, GlassyOtp, type GlassyOtpStage } from "./GlassyOtp";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, extra = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${extra}`); } };
const noop = () => {};
const h = (stage: GlassyOtpStage, over: Partial<React.ComponentProps<typeof GlassyOtp>> = {}) =>
  renderToStaticMarkup(<GlassyOtp stage={stage} value="" onChange={noop} maskedTo="XXXXXX0001" busy={false} message={null} shakeKey={0} resendAt={null} onSend={noop} onResend={noop} onVerify={noop} onContinue={noop} {...over} />).replace(/<!-- -->/g, "");

const send = h("send", { sendExtras: <i data-extra="1" /> });
ok("first stage: title, one button 'Send me a code', the extras drawn, no digit boxes", /Confirm It Is[\s\S]*You/.test(send) && /Send me a code/.test(send) && /data-extra/.test(send) && !/data-box/.test(send) && !/ims-access-code/.test(send));

const code = h("code", { value: "34", resendAt: Date.now() + 30_000 });
ok("code stage: six boxes, two filled, the 2/6 chip, the field is a numeric one-time-code field of 6", (code.match(/data-box="true"/g) ?? []).length === 6 && (code.match(/is-filled/g) ?? []).length === 2 && />2\/6</.test(code) && /inputMode="numeric"|inputmode="numeric"/i.test(code) && /autoComplete="one-time-code"|autocomplete="one-time-code"/i.test(code) && /maxLength="6"|maxlength="6"/i.test(code));
ok("code stage: says where the code went (masked) and that it checks by itself; the button is greyed until six digits", /XXXXXX0001/.test(code) && /verifies by itself/.test(code) && /disabled=""[^>]*>[\s\S]*Verify Code/.test(code));
ok("the fill under the button follows the digits (2 of 6)", /width:33\.3+\d*%/.test(code));
ok("the resend timer counts down while it is not yet allowed, no Resend button", /Resend in/.test(code) && !/>Resend</.test(code));
const again = h("code", { value: "", resendAt: Date.now() - 1000 });
ok("after the wait there is a Resend button", /Didn&#x27;t receive the code\?[\s\S]*>Resend</.test(again) || /Didn't receive the code\?[\s\S]*>Resend</.test(again));
const full = h("code", { value: "123456", busy: true });
ok("with all six digits and a check running: 'Verifying…', the field is locked, the fill is full", /Verifying…/.test(full) && /is-working/.test(full) && /disabled=""[^>]*aria-label/.test(full));
const wrong = h("code", { message: { tone: "error", text: "That code is not right. 4 tries are left." }, shakeKey: 2 });
ok("a wrong code: the message is an alert, the boxes are marked wrong and shake", /role="alert"[^>]*>That code is not right/.test(wrong) && /is-wrong/.test(wrong) && /gotp-shake/.test(wrong));
ok("no shake before any wrong code", !/gotp-shake/.test(code));
const done = h("verified");
ok("verified: green, 'Verified Successfully', Continue, no field, no boxes", /gotp--ok/.test(done) && /Verified[\s\S]*Successfully/.test(done) && />Continue</.test(done) && !/data-box/.test(done) && !/ims-access-code/.test(done) && true);
ok("the card never prints more than it is given: a full number cannot appear", !/\d{10}/.test(code) && !/\d{10}/.test(send));
ok("the words are neutral by default and an app can set its own (and its own foot line)", /sent to you first/.test(send) && !/IMS/.test(send) && /My own words/.test(h("send", { sendText: "My own words." })) && /Own note/.test(h("send", { sendNote: "Own note" })) && /stays confirmed for 15 minutes/.test(h("verified", { keptMinutes: 15 })) && !/minutes/.test(h("verified")));

const css = readFileSync(new URL("./otpCard.css", import.meta.url), "utf8");
ok("the stylesheet has the card, the two cut corners, the boxes, the fill and a reduced-motion rule", /\.gotp-card/.test(css) && /clip-path: polygon\(0 2\.25rem/.test(css) && /\.gotp-box\.is-active/.test(css) && /\.gotp-fill/.test(css) && /prefers-reduced-motion: reduce\) \{\s*\.gotp-wrap/.test(css));

// the opening of the video: the two corner pieces meet at the centre and return, a ring spreads, the contents appear; every new screen plays it
ok("the stylesheet has the opening: both corner pieces travel to the centre and back, a ring, the contents fading in, and the reduced-motion switch-off", /@keyframes gotp-tab-tl/.test(css) && /@keyframes gotp-tab-br/.test(css) && /@keyframes gotp-orb/.test(css) && /@keyframes gotp-content/.test(css) && /top: calc\(50% - 1\.2rem\); left: calc\(50% - 1\.2rem\)/.test(css) && /right: calc\(50% - 1\.2rem\); bottom: calc\(50% - 1\.2rem\)/.test(css) && /\.gotp-intro \.gotp-tab--tl, \.gotp-intro \.gotp-tab--br/.test(css));
ok("a message that appears later is not held back by the opening's delay", /\.gotp-card > :not\(\.gotp-msg\)/.test(css));
ok("only the code screen carries the opening and its ring (once, before the boxes); the first screen and the green end do not", /gotp-wrap gotp-intro/.test(h("code")) && /gotp-orb/.test(h("code")) && !/gotp-intro/.test(h("send")) && !/gotp-orb/.test(h("send")) && !/gotp-intro/.test(h("verified")) && !/gotp-orb/.test(h("verified")));

// the finale of the video: a light runs clockwise round every box, the boxes slide together, a green box with sparks, the tick, ripples, green corners, the words blur
ok("the stylesheet has the finale: the clockwise light, the merge to the centre, the core with sparks, the ripples, the green corner pieces and the blur of the words", /@property --gotp-ang/.test(css) && /conic-gradient\(from var\(--gotp-ang\)/.test(css) && /@keyframes gotp-spin[^}]*360deg/.test(css) && /@keyframes gotp-merge/.test(css) && /@keyframes gotp-spark/.test(css) && /@keyframes gotp-ripple/.test(css) && /\.gotp\[data-fin="4"\] \.gotp-tab/.test(css) && /@keyframes gotp-bout/.test(css) && /@keyframes gotp-bin/.test(css));
ok("the button keeps its blue in the green end and the edge does not turn green (only the tick, its rings and the two corner pieces do)", /--gotp-ba: 56 189 248/.test(css) && /linear-gradient\(180deg, rgb\(var\(--gotp-ba\)\)/.test(css) && !/^\.gotp--ok \{/m.test(css));
ok("the card starts with no finale running (data-fin 0) and the finale's parts are timed", /data-fin="0"/.test(h("code")) && FINALE_MS.light > 0 && FINALE_MS.merge > 0 && FINALE_MS.core > 0 && FINALE_MS.tick > 0);

// a whole code arriving at once is shown one digit at a time; typing, Backspace and clearing show at once
{
  const steps: number[] = [];
  for (let n = 0, guard = 0; n < 6 && guard < 20; guard++) { n = nextShown(n, 6); steps.push(n); }
  ok("a pasted code of six is shown 1,2,3,4,5,6", steps.join() === "1,2,3,4,5,6", steps.join());
  ok("typing one more digit shows it at once; Backspace and a cleared code show at once; nothing to do when equal", nextShown(2, 3) === 3 && nextShown(4, 3) === 3 && nextShown(6, 0) === 0 && nextShown(3, 3) === 3);
  ok("the last two digits of a jump still come one by one", nextShown(4, 6) === 5 && nextShown(5, 6) === 6);
}

console.log(`GlassyOtp selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
