// src/login/NeuTick.tsx   (dsp-shared)
//
// The green tick of the "Welcome Back!" side: a plain tick of ONE even thickness, two straight arms, each a clean rectangle with flat, square ends (my request, 2026-12-26; before, it was a pointed shape that looked like an arrow). It DRAWS ITSELF from the short arm to the long arm.
// The tick is one stroked line (TICK_PATH, flat ends, sharp corner). The drawing is a mask: a wider stroke along the same line is revealed by its dash offset (neu-login.css, .neu-tick-reveal), so the tick appears as if written by a pen. Until `drawn` is true nothing of it shows.
// It starts to draw when `drawn` turns true (NeuLoginCard decides when: success and the half turn passed) and takes --neu-draw-ms, which NeuLoginCard sets from its timing constants.
// Its size is the size of the box it is given (it fills it); its colour is emerald (a lighter emerald on the dark theme).

import * as React from "react";
import { cx } from "./cx";

/** The line of the tick in a 24 x 24 box: the short arm's flat end on the left, the sharp corner low in the middle, the long arm's flat end at the top right. To reshape the tick, change only these points and the width. */
const TICK_PATH = "M3.6 11.6 L9.6 17.6 L20.4 4.8";
/** The one thickness of both arms. */
const TICK_WIDTH = 3.4;

export default function NeuTick({ drawn, className }: { drawn: boolean; className?: string }) {
  const maskId = `neu-tick-${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cx("neu-tick", drawn && "neu-tick-on", className)}>
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <path className="neu-tick-reveal" d={TICK_PATH} pathLength={1} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="butt" strokeLinejoin="round" />
        </mask>
      </defs>
      <path d={TICK_PATH} mask={`url(#${maskId})`} fill="none" strokeWidth={TICK_WIDTH} strokeLinecap="butt" strokeLinejoin="miter" strokeMiterlimit={4} className="stroke-emerald-600 dark:stroke-emerald-400" />
    </svg>
  );
}
