// src/login/NeuTick.tsx   (dsp-shared)
//
// The green tick of the "Welcome Back!" side: a plain tick of ONE even thickness, two straight arms, each a clean rectangle whose corners are only a little rounded (my request, 2026-12-26; before, it was a pointed shape that looked like an arrow). It DRAWS ITSELF from the short arm to the long arm.
// The tick is TICK_SHAPE, two arms of one thickness (3.4) whose outer corners are rounded by a thin round-joined edge of the same colour. The drawing is a mask: a wide stroke along TICK_PATH, the middle line of the tick, is revealed by its dash offset (neu-login.css, .neu-tick-reveal), so the tick appears as if written by a pen. Until `drawn` is true nothing of it shows.
// It starts to draw when `drawn` turns true (NeuLoginCard decides when: success and the half turn passed) and takes --neu-draw-ms, which NeuLoginCard sets from its timing constants.
// Its size is the size of the box it is given (it fills it); its colour is emerald (a lighter emerald on the dark theme).

import * as React from "react";
import { cx } from "./cx";

/** The middle line of the tick in a 24 x 24 box: the short arm's end on the left, the corner low in the middle, the long arm's end at the top right. The drawing mask follows this line. */
const TICK_PATH = "M3.6 11.6 L9.6 17.6 L20.4 4.8";
/** The tick itself: that line made 3.4 thick, then every outer corner drawn 0.5 rounded (the shape is drawn 0.5 smaller on every side and given a 1 wide round-joined edge of the same colour). To reshape it, change both together. */
const TICK_SHAPE = "M3.11 12.80 L9.67 19.37 L20.99 5.96 L19.16 4.41 L9.53 15.83 L4.80 11.11 Z";

export default function NeuTick({ drawn, className }: { drawn: boolean; className?: string }) {
  const maskId = `neu-tick-${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cx("neu-tick", drawn && "neu-tick-on", className)}>
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <path className="neu-tick-reveal" d={TICK_PATH} pathLength={1} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="butt" strokeLinejoin="round" />
        </mask>
      </defs>
      <path d={TICK_SHAPE} mask={`url(#${maskId})`} strokeWidth="1" strokeLinejoin="round" className="fill-emerald-600 stroke-emerald-600 dark:fill-emerald-400 dark:stroke-emerald-400" />
    </svg>
  );
}
