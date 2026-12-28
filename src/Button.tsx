"use client";

// src/Button.tsx   (dsp-shared: the ONE button of every app; needs the app's `press` and `tile` classes and the colours primary, ink, line, card-solid).
// Import: import { Button } from "dsp-shared/Button";
//
// THE ONE-PRESS RULE (`once`, src/pressGate.ts): put `once` on a button whose work must not be done twice (raise, file, save, reset, close, re-open, send). From the instant it is pressed it cannot be pressed again until its work has ended, however slow the network: the second press is refused in memory at once (not after a redraw), the button shows its spinner and is off.
//   <Button once onClick={() => save(values)}>Save</Button>      // the handler RETURNS the promise of its work: the button waits for it
// A handler that returns no promise cannot say when its work ends; the button then stays shut for a short time and (in development) says so in the console.
// Do NOT put `once` on the buttons of a guided troubleshooting (the steps and answers a person presses again and again while the process is going on), nor on buttons that only open, close or switch something.

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";
import { createPressGate, pressOnce } from "./pressGate";
import { NeonStyle } from "./NeonStyle";
import { NEON_CLASS } from "./neonCss";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "danger"
    | "success"
    | "neon";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
  /** The one-press rule: while the work of `onClick` is going on the button cannot be pressed again (see the top of this file). */
  once?: boolean;
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-gradient-to-br from-primary-500 via-primary-600 to-primary-800 text-white shadow-[0_0.75rem_1.75rem_-0.65rem_rgb(2_132_199/0.75)] ring-1 ring-white/20 enabled:hover:-translate-y-0.5 enabled:hover:shadow-[0_1rem_2rem_-0.6rem_rgb(2_132_199/0.85)]",
  secondary:
    "tile bg-card-solid/75 text-ink hover:border-primary-500/40 hover:text-primary-700 dark:hover:text-primary-300",
  outline:
    "border border-line bg-card-solid/60 text-ink hover:border-primary-500/50 hover:text-primary-700 dark:hover:text-primary-300",
  ghost:
    "text-ink-soft hover:bg-primary-500/10 hover:text-ink dark:hover:text-primary-200",
  danger:
    "border border-red-500/35 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-300",
  success:
    "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_0.6rem_1.5rem_-0.5rem_rgb(16_185_129/0.6)] ring-1 ring-white/20 enabled:hover:-translate-y-0.5",
  // the neon hover button of my video (src/neonCss.ts): on a DARK page the neon style takes over the look; on a light page it does nothing, so this stays the primary look
  neon: "bg-gradient-to-br from-primary-500 via-primary-600 to-primary-800 text-white shadow-[0_0.75rem_1.75rem_-0.65rem_rgb(2_132_199/0.75)] ring-1 ring-white/20 enabled:hover:-translate-y-0.5 enabled:hover:shadow-[0_1rem_2rem_-0.6rem_rgb(2_132_199/0.85)] " + NEON_CLASS,
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-9 rounded-xl px-3 text-sm gap-1.5",
  md: "h-11 rounded-2xl px-4 text-base gap-2",
  lg: "h-13 rounded-2xl px-6 text-base gap-2.5",
  icon: "size-11 rounded-2xl p-0",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      once = false,
      disabled,
      type = "button",
      children,
      onClick,
      ...props
    },
    ref
  ) => {
    const gate = React.useRef(createPressGate());
    const [running, setRunning] = React.useState(false);
    const press = (event: React.MouseEvent<HTMLButtonElement>) => {
      if (!once) {
        onClick?.(event);
        return;
      }
      const accepted = pressOnce(gate.current, () => onClick?.(event), {
        onStart: () => setRunning(true),
        onEnd: () => setRunning(false),
        onSyncJob: () => {
          if (onClick && process.env.NODE_ENV !== "production") console.warn("Button once: the click handler returned no promise, so the button cannot tell when its work ends. Return the promise: onClick={() => save()}");
        },
      });
      if (!accepted) event.preventDefault();
    };
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading || running}
        className={cn(
          "press inline-flex shrink-0 cursor-pointer items-center justify-center font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-50",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
        onClick={press}
      >
        {variant === "neon" && <NeonStyle />}
        {(loading || running) && <Loader2 className="size-4 animate-spin" />}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
