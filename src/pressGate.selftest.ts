// src/pressGate.selftest.ts
// Run: npm test      (or: npx tsx src/pressGate.selftest.ts)
import { createPressGate, pressOnce } from "./pressGate";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`); } };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // the gate itself
  const g = createPressGate();
  ok("the first press may go on", g.enter() === true);
  ok("a second press is refused on the spot", g.enter() === false && g.busy === true);
  g.leave();
  ok("after leaving, the gate is open again", g.enter() === true);
  g.leave();

  // two presses in the same instant: only one job runs, however slow the job is
  const gate = createPressGate();
  let ran = 0, started = 0, ended = 0;
  const slow = () => new Promise<void>((r) => { ran++; setTimeout(r, 60); });
  const o = { onStart: () => started++, onEnd: () => ended++ };
  const a = pressOnce(gate, slow, o);
  const b = pressOnce(gate, slow, o);
  const c = pressOnce(gate, slow, o);
  ok("three quick presses start one job", a === true && b === false && c === false && ran === 1 && started === 1);
  await wait(10);
  ok("a press while the job is still going on is refused", pressOnce(gate, slow, o) === false);
  await wait(80);
  ok("the gate opens when the job ends", ended === 1 && gate.busy === false);
  ok("then the next press is accepted", pressOnce(gate, slow, o) === true);
  await wait(80);

  // a job that fails still opens the gate, and the failure is reported, not thrown into the page
  const gf = createPressGate();
  const errors: unknown[] = [];
  pressOnce(gf, () => Promise.reject(new Error("offline")), { onError: (e) => errors.push(e) });
  await wait(5);
  ok("a rejected job opens the gate and reports the error", gf.busy === false && errors.length === 1);

  // a job that throws at once opens the gate and lets the error out
  const gt = createPressGate();
  let thrown = false;
  try { pressOnce(gt, () => { throw new Error("bug"); }); } catch { thrown = true; }
  ok("a job that throws opens the gate and the error is not hidden", thrown && gt.busy === false);

  // a job with nothing to wait for holds the gate for a short while
  const gs = createPressGate();
  let hint = 0;
  pressOnce(gs, () => undefined, { syncHoldMs: 30, onSyncJob: () => hint++ });
  ok("a plain job keeps the gate shut for the hold time", pressOnce(gs, () => undefined) === false && hint === 1);
  await wait(50);
  ok("and opens it afterwards", gs.busy === false);

  console.log(`pressGate selftest: ${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
}
main();
