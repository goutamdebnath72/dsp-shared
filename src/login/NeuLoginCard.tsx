"use client";

// src/login/NeuLoginCard.tsx   (dsp-shared)
//
// The embossed round sign-in card (the circle with the SAIL logo, "SIGN IN", two fields and a Login button), and the green "Welcome Back!" side it flips to when sign-in succeeds.
// It is ONLY the look and the small interface habits: the eye that shows the password, the Caps Lock warning, the wobble on a mistake, the flip.
// THE FLIP STARTS AT THE CLICK: the moment the person presses Login the card turns over (status "submitting"), no spinner, no waiting on the front. The back says "Signing in" while the server answers; on success the tick draws itself (status "success"), on a mistake the card turns back
// and the fields wobble (status "idle" with an error).
// It knows nothing about NextAuth, password rules, redirects or who the user is. The page that uses it keeps the values, calls the server, and tells the card what to show through the props below.
//
// SIZES: nothing inside the circle has a size of its own. Every size is a multiple of --u (one 29.5th of the circle's diameter, set by .neu-card in neu-login.css), so changing only --neu-diameter (neu-login.css) makes the whole card grow or shrink in step.
//
// It lives in dsp-shared and is the ONE sign-in card of IMS and ESS (they used to keep seven identical copies). To use it in another app: import { NeuLoginCard } from "dsp-shared/login", add
// @import "../node_modules/dsp-shared/src/login/neu-login.css"; right after `@import "tailwindcss";` in globals.css (the path is from the css file; also keep the `@source` line for dsp-shared), put /sail-logo.png in the app's public folder,
// and have the `ink` / `ink-soft` / `primary` colours, the `font-heading` font and the `dark:` variant on [data-theme="dark"] available (ESS and IMS both have them).
// Used by: IMS app/login/page.tsx and ESS src/components/login/LoginCard.tsx.

import * as React from "react";
import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { cx } from "./cx";
import NeuField from "./NeuField";
import SailLogoBadge from "./SailLogoBadge";
import NeuTick from "./NeuTick";

/** The card's timing in milliseconds, in ONE place (the CSS reads these through variables on the outer box, the pages read neuSuccessHoldMs).
 *  The card turns over in FLIP, starting at the click; the tick starts to draw once the green side is half in view (HALF_TURN after the click, or at once if the server answers later than that) and takes DRAW; the line under the title ("Opening dashboard...") appears the moment the tick is finished, and the pages then wait HOLD more so that line can be read, and only then go on. */
export const NEU_FLIP_MS = 700;
export const NEU_HALF_TURN_MS = 350;
export const NEU_DRAW_MS = 750;
export const NEU_HOLD_MS = 450;

/** How long a page should keep the green side on screen once sign-in has succeeded, before it opens the next page. `sinceClickMs` is how long ago the person pressed Login: the tick never starts before the half turn,
 *  so a fast answer waits for the rest of it, a slow answer starts drawing at once. Then the drawing and a short hold. */
export function neuSuccessHoldMs(sinceClickMs: number): number {
  return Math.max(0, NEU_HALF_TURN_MS - sinceClickMs) + NEU_DRAW_MS + NEU_HOLD_MS;
}


export type NeuLoginStatus = "idle" | "submitting" | "success";

export interface NeuLoginCardProps {
  /** The big word under the logo. */
  title?: string;
  /** The small line under it (for example "IMS · Durgapur Steel Plant"). */
  subtitle: React.ReactNode;

  /** The first field's text and what it says when empty. Ignored when `identity` is given. */
  userId: string;
  onUserIdChange: (value: string) => void;
  userIdPlaceholder: string;
  userIdLabel: string;
  userIdMaxLength?: number;
  /** When the person is already known (ESS "Welcome back, name"), this replaces the first field and the cursor starts in the password field. */
  identity?: React.ReactNode;

  password: string;
  onPasswordChange: (value: string) => void;

  /** idle = ready (the front), submitting = the card has turned over and waits for the answer ("Signing in" on the back), success = the tick draws itself on the back. A change from submitting back to idle is a mistake: the card turns back. */
  status: NeuLoginStatus;
  /** What went wrong, or null. Both fields turn red while it is not null. */
  error: React.ReactNode | null;
  /** Change this number on every mistake (even the same one twice) and the fields wobble again. */
  shakeKey: number;
  /** Called when the person presses Login or Enter. The card has already stopped the browser's own form submit. */
  onSubmit: () => void;

  submitLabel?: string;
  /** The back while the server answers (the tick has not been drawn yet). */
  pending?: { title: string; subtitle: string; note: string };
  /** The back once sign-in has succeeded. */
  success: { title: string; subtitle: string; note: string };
  /** Something small below the Login button (for example a "Not you?" link). */
  footer?: React.ReactNode;
  /** Extra classes for the card's outer box (its place in the page: order, alignment). They go HERE and not on a wrapper, because the card's width is a percentage of its own parent. */
  className?: string;
  /** Extra inline style for the same outer box (for example the arrival settle of dsp-shared/loginSettle). Same reason as className: not on a wrapper. */
  style?: React.CSSProperties;
}

export default function NeuLoginCard({
  title = "SIGN IN",
  subtitle,
  userId,
  onUserIdChange,
  userIdPlaceholder,
  userIdLabel,
  userIdMaxLength = 32,
  identity,
  password,
  onPasswordChange,
  status,
  error,
  shakeKey,
  onSubmit,
  submitLabel = "Login",
  pending = { title: "Signing in", subtitle: "Checking your credentials", note: "Please wait..." },
  success,
  footer,
  className,
  style,
}: NeuLoginCardProps) {
  const [showPw, setShowPw] = React.useState(false);
  const [capsLock, setCapsLock] = React.useState(false);
  const isSuccess = status === "success";
  /** The card is turned over from the click on (waiting for the answer, or signed in). */
  const flipped = status !== "idle";
  const invalid = error !== null;
  const formRef = React.useRef<HTMLFormElement>(null);

  // The tick is drawn when sign-in has succeeded AND the green side is half in view (the answer may come before the turn is half done, or long after it).
  const [turned, setTurned] = React.useState(false);
  React.useEffect(() => {
    if (!flipped) return;
    const timer = window.setTimeout(() => setTurned(true), NEU_HALF_TURN_MS);
    return () => {
      window.clearTimeout(timer);
      setTurned(false);
    };
  }, [flipped]);
  const tickDrawn = isSuccess && turned;
  // The success texts wait until the tick has finished drawing (until then the back keeps saying "Signing in"), so "Opening dashboard..." appears right when the tick ends.
  const [tickDone, setTickDone] = React.useState(false);
  React.useEffect(() => {
    if (!tickDrawn) return;
    const timer = window.setTimeout(() => setTickDone(true), NEU_DRAW_MS);
    return () => {
      window.clearTimeout(timer);
      setTickDone(false);
    };
  }, [tickDrawn]);

  // After a mistake the card turns back; the cursor goes to the password (it was cleared) as the front comes into view.
  const wasFlipped = React.useRef(false);
  React.useEffect(() => {
    if (flipped) {
      wasFlipped.current = true;
      return;
    }
    if (!wasFlipped.current) return;
    wasFlipped.current = false;
    const timer = window.setTimeout(() => formRef.current?.querySelector<HTMLInputElement>("#password")?.focus(), NEU_HALF_TURN_MS);
    return () => window.clearTimeout(timer);
  }, [flipped]);

  // A wobble that comes together with the card turning back waits until the front is half in view (otherwise it would be spent on the hidden side); a wobble without a turn (a field left empty) starts at once.
  const [seen, setSeen] = React.useState({ status, shakeKey, late: false });
  if (seen.status !== status || seen.shakeKey !== shakeKey) {
    setSeen({ status, shakeKey, late: seen.status !== "idle" && status === "idle" });
  }

  const handleKeyState = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(e.getModifierState("CapsLock"));
  };

  return (
    <div
      className={cx("neu-card-box shrink-0", className)}
      style={{ ...style, "--neu-flip-ms": `${NEU_FLIP_MS}ms`, "--neu-half-turn": `${NEU_HALF_TURN_MS}ms`, "--neu-draw-ms": `${NEU_DRAW_MS}ms` } as React.CSSProperties}
    >
      <div className="neu-card">
      <div
        className={cx(
          "relative aspect-square w-full transition-transform [transition-duration:var(--neu-flip-ms)] [transform-style:preserve-3d] [transition-timing-function:cubic-bezier(0.22,1.12,0.36,1)]",
          flipped && "[transform:rotateY(180deg)]"
        )}
      >
        {/* Front surface: the embossed circular Sign In card */}
        <div
          aria-hidden={flipped}
          inert={flipped}
          className={cx(
            "neu-circle absolute inset-0 flex flex-col items-center justify-center rounded-full px-8 py-6 [backface-visibility:hidden] [-webkit-backface-visibility:hidden]",
            flipped && "pointer-events-none"
          )}
        >
          <div className="flex w-full max-w-[calc(17.25*var(--u))] flex-col items-center">
            <SailLogoBadge />

            <h1 className="font-heading text-[length:calc(1.35*var(--u))] font-extrabold tracking-[0.08em] text-ink">{title}</h1>
            <p className="mt-0.5 text-[length:calc(0.75*var(--u))] font-semibold tracking-wide text-ink-soft">{subtitle}</p>

            <form
              ref={formRef}
              onSubmit={(event) => {
                event.preventDefault();
                onSubmit();
              }}
              className="mt-4 w-full"
              noValidate
            >
              <div key={shakeKey} className={cx("space-y-3", shakeKey > 0 && cx("neu-tilt", seen.late && "neu-tilt-late"))}>
                {identity ?? (
                  <NeuField
                    icon={<UserRound />}
                    invalid={invalid}
                    id="userId"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoFocus
                    maxLength={userIdMaxLength}
                    value={userId}
                    onChange={(e) => onUserIdChange(e.target.value)}
                    placeholder={userIdPlaceholder}
                    aria-label={userIdLabel}
                  />
                )}

                <NeuField
                  icon={<LockKeyhole />}
                  invalid={invalid}
                  id="password"
                  name="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  autoFocus={identity !== undefined}
                  maxLength={128}
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                  onKeyUp={handleKeyState}
                  onKeyDown={handleKeyState}
                  placeholder="Password"
                  aria-label="Password"
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPw((s) => !s)}
                      aria-label={showPw ? "Hide password" : "Show password"}
                      aria-pressed={showPw}
                      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-primary-600/80 transition hover:text-primary-700 dark:text-sky-300/90 dark:hover:text-sky-200"
                    >
                      {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  }
                />
              </div>

              <div className="flex min-h-6 items-center justify-center py-0.5 text-center">
                {error ? (
                  <p role="alert" className="text-[length:calc(0.75*var(--u))] font-semibold leading-tight text-rose-700 dark:text-rose-300">
                    {error}
                  </p>
                ) : capsLock ? (
                  <p className="text-[length:calc(0.75*var(--u))] font-semibold leading-tight text-amber-800 dark:text-amber-300">Caps Lock is on.</p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={flipped}
                className="neu-btn flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full font-heading text-[length:calc(0.9375*var(--u))] font-bold tracking-[0.02em] text-primary-700 disabled:cursor-not-allowed disabled:opacity-60 dark:text-white"
              >
                <span>{submitLabel}</span>
              </button>
              {footer}
            </form>
          </div>
        </div>

        {/* Opposite surface: the card turns over to it at the click ("Signing in"), and the tick draws itself on it when sign-in succeeds */}
        <div
          aria-live="polite"
          className="neu-circle-success absolute inset-0 flex flex-col items-center justify-center rounded-full px-10 text-center [backface-visibility:hidden] [-webkit-backface-visibility:hidden] [transform:rotateY(180deg)]"
        >
          <div className="relative grid size-19 place-items-center">
            <span
              aria-hidden
              className={cx(
                "pointer-events-none absolute inset-0 rounded-full bg-emerald-400/25 blur-[calc(0.75*var(--u))] transition-opacity duration-500",
                isSuccess ? "opacity-100" : "opacity-0"
              )}
            />
            {/* While the answer is awaited a thin arc turns around the badge, so the back never looks idle; it fades as the tick starts to draw. */}
            <span aria-hidden className={cx("neu-wait-arc pointer-events-none absolute text-emerald-500 transition-opacity duration-300 dark:text-emerald-400", flipped && "neu-wait-on", isSuccess ? "opacity-0" : "opacity-100")} />
            <div className={cx("neu-badge relative grid size-full place-items-center rounded-full", flipped && "neu-pop")}>
              <NeuTick drawn={tickDrawn} className="size-11" />
            </div>
          </div>

          {/* The two texts sit in the same place and cross-fade, so the card does not change size when the answer comes. */}
          <div className="mt-5 grid justify-items-center">
            <BackText text={pending} shown={!tickDone} />
            <BackText text={success} shown={tickDone} />
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

/** One of the two texts of the back (title, line, small green pill). Both are laid in the same grid cell; only the shown one is visible. */
function BackText({ text, shown }: { text: { title: string; subtitle: string; note: string }; shown: boolean }) {
  return (
    <div aria-hidden={!shown} className={cx("col-start-1 row-start-1 flex flex-col items-center transition-opacity duration-300", shown ? "opacity-100" : "opacity-0")}>
      <h2 className="font-heading text-[length:calc(1.65*var(--u))] font-extrabold tracking-tight text-ink">{text.title}</h2>
      <p className="mt-1 text-[length:calc(0.95*var(--u))] font-semibold text-ink-soft">{text.subtitle}</p>
      <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1 text-[length:calc(0.75*var(--u))] font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-300">
        <span className="size-2 animate-pulse rounded-full bg-emerald-500 dark:bg-emerald-400" />
        <span>{text.note}</span>
      </div>
    </div>
  );
}
