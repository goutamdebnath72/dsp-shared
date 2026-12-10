// src/login/NeuTick.tsx   (dsp-shared)
//
// The green tick of the "Welcome Back!" side: a solid shape with two SHARP ends that is thickest at the corner and thins toward both tips (not a line of even thickness), and that DRAWS ITSELF from the short tip to the long tip.
// The drawing is a mask: a thick stroke along the middle of the tick is revealed by its dash offset (neu-login.css, .neu-tick-reveal), so the shape appears as if written by a pen. Until `drawn` is true nothing of it shows.
// It starts to draw when `drawn` turns true (NeuLoginCard decides when: success and the half turn passed) and takes --neu-draw-ms, which NeuLoginCard sets from its timing constants.
// Its size is the size of the box it is given (it fills it); its colour is emerald (a lighter emerald on the dark theme).

import * as React from "react";
import { cx } from "./cx";

/** The outline of the tick in a 24 x 24 box: a short sharp tip on the left, the corner low in the middle (the thickest part), a long sharp tip at the top right. To reshape the tick, change only these points. */
const TICK_SHAPE = "M2.6 12.2 L9.5 14.9 L21.6 3.8 L9.9 19.2 Z";
/** The line the drawing follows (tip, corner, tip); the mask's stroke is wide enough to cover the outline on both sides of it. */
const TICK_PATH = "M2.6 12.2 L9.7 17 L21.8 3.6";

export default function NeuTick({ drawn, className }: { drawn: boolean; className?: string }) {
  const maskId = `neu-tick-${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cx("neu-tick", drawn && "neu-tick-on", className)}>
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <path className="neu-tick-reveal" d={TICK_PATH} pathLength={1} fill="none" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
        </mask>
      </defs>
      <path d={TICK_SHAPE} mask={`url(#${maskId})`} className="fill-emerald-600 dark:fill-emerald-400" />
    </svg>
  );
}
