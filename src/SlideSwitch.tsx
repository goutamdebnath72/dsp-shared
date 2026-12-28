// src/SlideSwitch.tsx   (dsp-shared: the ONE sliding choice switch of all three apps; there is no other file like it).
//
// A pill with two or more choices and a coloured thumb that SLIDES to the chosen one with the slow-motion stretch-and-bounce of dsp-shared/SlideTrack (the one sliding pill of all the apps; the thumb is its pill): the super-admin dashboard's General / System view, the Raise form's For Myself / Another User, and any
// place that needs "pick one of a few" in future. It is controlled: the page keeps the value, this draws it.
//
//   <SlideSwitch ariaLabel="Raise incident for" value={raiseFor} onChange={setRaiseFor} tone="amber"
//     options={[{ value: "self", label: "For Myself", icon: <UserCheck className="size-3.5" /> },
//               { value: "other", label: "Another User", icon: <UserPlus className="size-3.5" />, disabled: false }]} />
//
// Everything that can differ is a setting, nothing is written into the page that uses it:
//   options[].value / label / icon  what a choice is and shows;   disabled  a choice that cannot be picked now;   title  its hover text;
//   options[].wrap                  puts the choice's button inside something else (the dashboard wraps "System View" in a tooltip); it receives the ready button and returns what to draw in its place;
//   tone                            the colour of the thumb and of the pill's edge: "primary" (the app's blue), "amber", "violet", "emerald", "rose". A new colour is one more line in TONES below.
//   size                            "sm" (small pages, in a header row) or "md" (a page's own control);   className  extra classes for the pill.
// Any number of options works (the thumb is measured from the chosen button); a value that matches no option shows no thumb.
// Needs in the app: the Tailwind scan of this package (@source "…/node_modules/dsp-shared/src" in the stylesheet) and the colours `ink`, `ink-soft`, `primary`. Import: import SlideSwitch from "dsp-shared/SlideSwitch";

import type { ReactElement, ReactNode } from "react";
import { cn } from "./cn";
import SlideTrack from "./SlideTrack";

export type SlideSwitchTone = "primary" | "amber" | "violet" | "emerald" | "rose";
export type SlideSwitchSize = "sm" | "md";

export interface SlideSwitchOption<V extends string = string> {
  value: V;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  title?: string;
  /** Put the ready button inside something else (a tooltip, a popover) and return what to draw. */
  wrap?: (button: ReactElement) => ReactNode;
}

export interface SlideSwitchProps<V extends string = string> {
  options: readonly SlideSwitchOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** What the group is, for a screen reader ("Raise incident for"). */
  ariaLabel: string;
  tone?: SlideSwitchTone;
  size?: SlideSwitchSize;
  className?: string;
}

/** Whole class names (Tailwind reads them as written): the thumb, the text on it, and the pill's edge. */
const TONES: Record<SlideSwitchTone, { thumb: string; on: string; edge: string }> = {
  primary: { thumb: "bg-gradient-to-br from-primary-500 to-primary-700 shadow-sm", on: "text-white", edge: "border-sky-500/25 dark:border-sky-400/25" },
  amber: { thumb: "bg-gradient-to-br from-amber-400 to-orange-500 shadow-[0_0.25rem_0.9rem_-0.2rem_rgb(245_158_11/0.65)]", on: "text-slate-900", edge: "border-amber-500/45 dark:border-amber-400/45" },
  violet: { thumb: "bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-[0_0.25rem_0.9rem_-0.2rem_rgb(139_92_246/0.65)]", on: "text-white", edge: "border-violet-500/40 dark:border-violet-400/40" },
  emerald: { thumb: "bg-gradient-to-br from-emerald-400 to-teal-500 shadow-[0_0.25rem_0.9rem_-0.2rem_rgb(16_185_129/0.6)]", on: "text-slate-900", edge: "border-emerald-500/40 dark:border-emerald-400/40" },
  rose: { thumb: "bg-gradient-to-br from-rose-500 to-pink-600 shadow-[0_0.25rem_0.9rem_-0.2rem_rgb(244_63_94/0.6)]", on: "text-white", edge: "border-rose-500/40 dark:border-rose-400/40" },
};

const SIZES: Record<SlideSwitchSize, string> = {
  sm: "px-3 py-1.5 text-[0.75rem] font-bold",
  md: "px-4 py-1.5 text-xs font-semibold sm:px-5 sm:text-sm",
};

export default function SlideSwitch<V extends string = string>({ options, value, onChange, ariaLabel, tone = "primary", size = "md", className }: SlideSwitchProps<V>) {
  const t = TONES[tone];

  return (
    <SlideTrack
      role="group"
      aria-label={ariaLabel}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      pillClassName={cn("rounded-full", t.thumb)}
      className={cn(
        "relative inline-grid rounded-full border bg-white/85 p-1 shadow-[0_1px_0_rgb(255_255_255/0.85)_inset,0_0.35rem_1rem_-0.4rem_rgb(3_105_161/0.18)] backdrop-blur-xl dark:bg-gradient-to-r dark:from-sky-950/75 dark:via-[#0d2236]/90 dark:to-[#071522]/95 dark:shadow-[0_1px_0_rgb(255_255_255/0.12)_inset,0_0.5rem_1.25rem_-0.4rem_rgb(0_0_0/0.6)]",
        t.edge,
        className,
      )}
    >
      {options.map((o) => {
        const chosen = o.value === value;
        const button = (
          <button
            key={o.value}
            type="button"
            disabled={o.disabled}
            title={o.title}
            data-slide-item
            aria-pressed={chosen}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full disabled:cursor-not-allowed disabled:opacity-45",
              SIZES[size],
              chosen ? t.on : "text-ink-soft hover:text-ink",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
        return o.wrap ? <span key={o.value} className="contents">{o.wrap(button)}</span> : button;
      })}
    </SlideTrack>
  );
}
