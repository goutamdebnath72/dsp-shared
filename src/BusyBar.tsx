// src/BusyBar.tsx   (dsp-shared)
// Import: import { BusyBar, BusyBarFill } from "dsp-shared/BusyBar";
//
// THE SLIDING BAR along the top edge of a window that is busy (a save, an upload, "Opening…"), written once (my request, 2026-12-30): a thin track with a third-width coloured bar sliding across it again and again, by the plain CSS animation of waitingMotion.css.
// It was drawn three times in ESS with framer-motion counting every frame in JavaScript; it looks the same now and costs no script.
// <BusyBar trackClassName="bg-primary-500/15" fillClassName="from-primary-400 to-violet-400" /> draws the track and the bar. A window that fades the track in and out itself (the catalogue) keeps its own track and puts <BusyBarFill fillClassName=… /> inside it.
// Put it in a box that is `relative` (the track is absolute along the box's top edge, over the content).
import * as React from "react";
import { cn } from "./cn";

export function BusyBarFill({ fillClassName }: { fillClassName?: string }) {
  return <span className={cn("dsp-busybar-fill block h-full w-1/3 rounded-full bg-gradient-to-r", fillClassName)} />;
}

export function BusyBar({ trackClassName, fillClassName }: { trackClassName?: string; fillClassName?: string }) {
  return (
    <div aria-hidden className={cn("absolute inset-x-0 top-0 z-10 h-1 overflow-hidden", trackClassName)}>
      <BusyBarFill fillClassName={fillClassName} />
    </div>
  );
}

export default BusyBar;
