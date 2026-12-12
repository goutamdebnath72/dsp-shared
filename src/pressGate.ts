// src/pressGate.ts   (dsp-shared: THE ONE-PRESS RULE of every app. Pure: no React, no DOM; the selftest pins it.)
//
// THE RULE (the owner, 2026-12-12): a button that creates or changes something (raises an incident, files a report, resets a password, closes or re-opens a record) must not be pressable twice while its work is going on, however slow or fast the network is. Pressing it a second time (a double click, a click and the Enter key, an impatient third click on a slow line) used to raise the same incident several times.
// HOW: a gate in plain memory (not React state), so the second press is refused ON THE SPOT, before the screen has had time to redraw. `pressOnce` runs the button's job under the gate; the gate opens again when the job ends, successfully or not.
// WHICH BUTTONS: only the ones whose work must not be repeated (see Button's `once`). The buttons of a guided troubleshooting (the steps and answers that a person presses again and again while the process is going on) are NOT under the rule.
// Used by Button (`once`) and by the useSingleFlight hook; the same gate guards a form's own submit.

export interface PressGate {
  /** Try to take the gate: true when this press may go on, false when another press is still being served. */
  enter(): boolean;
  /** Open the gate again. */
  leave(): void;
  readonly busy: boolean;
}

export function createPressGate(): PressGate {
  let flying = false;
  return {
    enter() {
      if (flying) return false;
      flying = true;
      return true;
    },
    leave() {
      flying = false;
    },
    get busy() {
      return flying;
    },
  };
}

const isThenable = (v: unknown): v is PromiseLike<unknown> => typeof v === "object" && v !== null && typeof (v as { then?: unknown }).then === "function";

export interface PressOptions {
  /** called when the press is accepted (switch the button off, show the spinner) */
  onStart?: () => void;
  /** called when the job has ended (switch it on again) */
  onEnd?: () => void;
  /** a job that returns nothing to wait for cannot say when it ends: the gate then stays shut this long (ms), default 700 */
  syncHoldMs?: number;
  /** called when a job that returned a promise could not end the happy way; default: console.error. (The press itself never throws for it: the gate must open again.) */
  onError?: (error: unknown) => void;
  /** called when a job returned no promise: a hint to the developer that the rule cannot see when its work ends */
  onSyncJob?: () => void;
}

/** Runs `job` under `gate`. Returns false (and does nothing) when the gate is shut: the press is refused. */
export function pressOnce(gate: PressGate, job: () => unknown, o: PressOptions = {}): boolean {
  if (!gate.enter()) return false;
  o.onStart?.();
  const end = () => {
    gate.leave();
    o.onEnd?.();
  };
  let result: unknown;
  try {
    result = job();
  } catch (error) {
    end();
    throw error;
  }
  if (isThenable(result)) {
    result.then(end, (error) => {
      end();
      (o.onError ?? ((e) => console.error(e)))(error);
    });
  } else {
    o.onSyncJob?.();
    setTimeout(end, o.syncHoldMs ?? 700);
  }
  return true;
}
