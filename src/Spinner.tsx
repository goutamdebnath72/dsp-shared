// src/Spinner.tsx   (dsp-shared)
// Import: import { Spinner } from "dsp-shared/Spinner";
//
// THE ONE TURNING ARC of all three apps (my request, 2026-12-30). It is drawn exactly as the arc the apps used before (a three-quarter circle with round ends, 2-unit line, in the colour of the text around it), but as a small SVG of its own, turned by the plain
// CSS animation of waitingMotion.css, so no app needs an icon library for it and no JavaScript runs while it turns.
// Use it with the size and colour classes the place already had: <Spinner className="size-4 text-primary-500" />. Without a size it is 1.5 rem. It is hidden from screen readers (the busy button or region says "busy" itself: aria-busy); give `label` for a lone spinner that must be announced.
import * as React from "react";
import { cn } from "./cn";

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("dsp-spinner size-6", className)}
      {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

export default Spinner;
