"use client";

// src/useSingleFlight.ts   (dsp-shared: moved here from IMS, hooks/useSingleFlight.ts, so every app has the one copy)
// RUNS A JOB ONCE AT A TIME: the one-press rule (src/pressGate.ts) for a form that is not a plain button (a form's own submit, a dialog's Enter key). While a job is running, asking for it again does nothing, decided on the spot (in memory, not in a render), so two fast clicks, or a click and the Enter key, can never both get through before the screen has caught up.
// `busy` is for the screen: use it to disable the button and show "Submitting...". When the job ends, successfully or not, the next one is allowed.
// For an ordinary button prefer `<Button once onClick={() => job()}>` (src/Button.tsx).
import * as React from "react";
import { createPressGate } from "./pressGate";

export function useSingleFlight(): { busy: boolean; run: <T>(job: () => Promise<T>) => Promise<T | undefined> } {
  const gate = React.useRef(createPressGate());
  const [busy, setBusy] = React.useState(false);
  const run = React.useCallback(async <T,>(job: () => Promise<T>): Promise<T | undefined> => {
    if (!gate.current.enter()) return undefined;
    setBusy(true);
    try {
      return await job();
    } finally {
      gate.current.leave();
      setBusy(false);
    }
  }, []);
  return { busy, run };
}

export default useSingleFlight;
