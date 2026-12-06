// src/Button.tsx   (dsp-shared: the ONE button of every app; needs the app's `press` and `tile` classes and the colours primary, ink, line, card-solid).
// Import: import { Button } from "dsp-shared/Button";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "danger"
    | "success";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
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
      disabled,
      type = "button",
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "press inline-flex shrink-0 cursor-pointer items-center justify-center font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-50",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="size-4 animate-spin" />}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
