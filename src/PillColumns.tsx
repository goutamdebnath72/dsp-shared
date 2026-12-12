"use client";

// src/PillColumns.tsx   (dsp-shared: the ONE copy of the pill column chart; there is no other file like it).
//
// The column-chart design the owner chose on 2026-12-11 (from a video, tried on the ESS tax page's "Month by month", "yes it looks great"): fat bars with FULLY ROUNDED ends (pills), tight gaps, NO track, no axes and no grid lines; a soft
// top-to-bottom gradient in the palette the owner chose (see TONES); the tallest bar lifted as the accent (brighter with a glow in the dark theme, deeper in the light one); the label of each column in small, spaced, upper-case letters underneath. A column with nothing yet
// (value null) is a small faint dot, so it is still seen. The bars grow up from the bottom one after the other; `resetKey` grows them again when the data changes. Hovering a bar brightens it and its `title` is the tooltip.
// WHERE IT FITS (the owner wants it only where it suits): ONE series of a FEW columns (up to about twelve; the columns share the width equally, six on a line on a phone), each with a short label, values not below zero, where the eye wants the shape and the hover (or `valueLabel`) gives the figure.
// WHERE IT DOES NOT: stacked bars, thirty bars or more, a chart that must show its axis or a baseline other than zero, negative values, and tiny sparklines.
// Props: items ({ key, label, value | null, title?, tone?, valueLabel? }), label (for the screen reader), resetKey, heightClass (default "h-40"), fill (true: the chart takes all the height its parent gives, the bars use what the labels leave; then heightClass is not used), className, highlight (default true: the tallest bar is the accent), lightOnly (true in an app with no dark theme, such as the intranet: Tailwind's dark: would otherwise follow the visitor's OS setting and draw dark-theme bars on a white card).
//   tone: "sky" (default) | "amber" | "emerald" | "violet" | "rose" | "slate": the colour of that bar (the accent bar keeps its own bright look in every tone).  valueLabel: a short text above the bar (use it when there are few bars and the figure matters).
// No animation library: the growth is a css transition, so every app can use it. Needs the apps' stylesheet to scan this package (@source "…/node_modules/dsp-shared/src"), and the colours `primary-*`, `ink`, `ink-soft`, `line`. Everything is in rem.
// Import: import PillColumns from "dsp-shared/PillColumns";

import * as React from "react";
import { pillLayout } from "./pillLayout";

export type PillTone = "sky" | "amber" | "emerald" | "violet" | "rose" | "slate";
export interface PillItem { key: string; label: string; value: number | null; title?: string; tone?: PillTone; valueLabel?: string }

// complete class strings (Tailwind finds a class only when it is written out whole)
// THE COLOURS: two tones use the gradient pairs of the palette the owner chose on 2026-12-11 (from a video): sky = Sky Cyan, amber = Coral Rose. The other four (emerald, violet, slate, rose) keep the earlier deep colours, which the owner preferred
// for "Resolved", "Pending" and "Closed" (the palette's pale Indigo, Emerald and Khaki looked washed out beside the two lively ones). The tone names are kept so no caller changes.
// A palette bar runs from a paler shade of the pair at its top to the strong colour at its foot (the palest end of a pair would vanish on a white card); its accent bar deepens in the light theme, and in the dark theme brightens with a glow. No text sits on a bar.
const TONES: Record<PillTone, { bar: string; barDark: string; accent: string; accentDark: string }> = {
  // Sky Cyan 14D3F7 to B1FDFA
  sky: {
    bar: "bg-gradient-to-b from-[#5be6f8] to-[#14d3f7]", barDark: "dark:from-[#4be2f8e6] dark:to-[#14d3f7a6]",
    accent: "bg-gradient-to-b from-[#14d3f7] to-[#0e98b2] shadow-[0_0.6rem_1.6rem_-0.4rem_rgb(20_211_247/0.6)]", accentDark: "dark:from-[#b1fdfa] dark:to-[#14d3f7] dark:shadow-[0_0_1.6rem_-0.1rem_rgb(20_211_247/0.55)]",
  },
  // Coral Rose FF5F6F to FFC372
  amber: {
    bar: "bg-gradient-to-b from-[#ffb472] to-[#ff5f6f]", barDark: "dark:from-[#ff8270e6] dark:to-[#ff5f6fa6]",
    accent: "bg-gradient-to-b from-[#ff5f6f] to-[#b84450] shadow-[0_0.6rem_1.6rem_-0.4rem_rgb(255_95_111/0.6)]", accentDark: "dark:from-[#ffc372] dark:to-[#ff5f6f] dark:shadow-[0_0_1.6rem_-0.1rem_rgb(255_95_111/0.55)]",
  },
  emerald: {
    bar: "bg-gradient-to-b from-emerald-300 to-emerald-500", barDark: "dark:from-emerald-400/90 dark:to-emerald-600/60",
    accent: "bg-gradient-to-b from-emerald-500 to-emerald-800 shadow-[0_0.6rem_1.6rem_-0.4rem_rgb(5_150_105/0.6)]", accentDark: "dark:from-emerald-100 dark:to-emerald-400 dark:shadow-[0_0_1.6rem_-0.1rem_rgb(52_211_153/0.5)]",
  },
  violet: {
    bar: "bg-gradient-to-b from-violet-300 to-violet-500", barDark: "dark:from-violet-400/90 dark:to-violet-600/60",
    accent: "bg-gradient-to-b from-violet-500 to-violet-800 shadow-[0_0.6rem_1.6rem_-0.4rem_rgb(124_58_237/0.6)]", accentDark: "dark:from-violet-100 dark:to-violet-400 dark:shadow-[0_0_1.6rem_-0.1rem_rgb(167_139_250/0.5)]",
  },
  slate: {
    bar: "bg-gradient-to-b from-slate-300 to-slate-500", barDark: "dark:from-slate-300/80 dark:to-slate-500/60",
    accent: "bg-gradient-to-b from-slate-500 to-slate-800 shadow-[0_0.6rem_1.6rem_-0.4rem_rgb(71_85_105/0.6)]", accentDark: "dark:from-slate-100 dark:to-slate-400 dark:shadow-[0_0_1.6rem_-0.1rem_rgb(203_213_225/0.4)]",
  },
  rose: {
    bar: "bg-gradient-to-b from-rose-300 to-rose-500", barDark: "dark:from-rose-400/90 dark:to-rose-600/60",
    accent: "bg-gradient-to-b from-rose-500 to-rose-800 shadow-[0_0.6rem_1.6rem_-0.4rem_rgb(225_29_72/0.6)]", accentDark: "dark:from-rose-100 dark:to-rose-400 dark:shadow-[0_0_1.6rem_-0.1rem_rgb(251_113_133/0.5)]",
  },
};

export default function PillColumns({ items, label, resetKey, heightClass = "h-40", fill = false, className = "", highlight = true, lightOnly = false }: { items: PillItem[]; label: string; resetKey?: string; heightClass?: string; fill?: boolean; className?: string; highlight?: boolean; lightOnly?: boolean }) {
  const hasValues = items.some((i) => i.valueLabel);
  const { pct, peak } = React.useMemo(() => pillLayout(items.map((i) => i.value)), [items]);
  // The bars start at zero height and grow once the page is shown; a new resetKey starts them over (with no transition on the way down).
  const [grown, setGrown] = React.useState(false);
  React.useEffect(() => {
    setGrown(false);
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setGrown(true)); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [resetKey]);

  return (
    <div
      className={`grid gap-x-1.5 gap-y-5 ${fill ? "h-full" : ""} [grid-template-columns:repeat(var(--pc-m),minmax(0,1fr))] sm:[grid-template-columns:repeat(var(--pc-n),minmax(0,1fr))] ${className}`}
      style={{ "--pc-n": Math.max(1, items.length), "--pc-m": Math.max(1, Math.min(items.length, 6)) } as React.CSSProperties}
      role="img"
      aria-label={label}
    >
      {items.map((it, i) => {
        const strong = highlight && i === peak;
        const tone = TONES[it.tone ?? "sky"];
        const p = pct[i];
        return (
          <div key={it.key} title={it.title} className={`group flex min-w-0 flex-col items-center gap-2.5 ${fill ? "h-full" : ""}`}>
            <div className={`flex w-full flex-col items-center justify-end ${fill ? "min-h-0 flex-1" : heightClass} ${hasValues ? "pt-6" : ""}`}>
              {p === null ? (
                <span className="block size-2 rounded-full bg-line" />
              ) : (
                <>
                  {it.valueLabel && <span className={`mb-1.5 text-xs font-bold tabular-nums transition-opacity duration-500 ${grown ? "opacity-100" : "opacity-0"} ${strong ? "text-ink" : "text-ink-soft"}`}>{it.valueLabel}</span>}
                  <span
                    className={`block min-h-5 w-full ${items.length <= 8 ? "max-w-14" : "max-w-11"} rounded-full group-hover:brightness-110 motion-reduce:transition-none ${strong ? tone.accent : tone.bar} ${lightOnly ? "" : strong ? tone.accentDark : tone.barDark}`}
                    style={{ height: grown ? `${p}%` : "0%", transition: grown ? `height 0.8s cubic-bezier(0.16, 1, 0.3, 1) ${i * 0.045}s, filter 0.3s` : "none" }}
                  />
                </>
              )}
            </div>
            <span className={`max-w-full truncate text-[0.6875rem] font-semibold uppercase tracking-[0.14em] sm:text-xs ${strong ? "text-ink" : "text-ink-soft"}`}>{it.label}</span>
          </div>
        );
      })}
    </div>
  );
}
