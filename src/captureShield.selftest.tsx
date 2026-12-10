// src/captureShield.selftest.tsx
// Run: npx tsx src/captureShield.selftest.tsx
// The screenshot-shortcut rule, and that the hook starts uncovered on the server.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CAPTURE_HOLD_MS, CAPTURE_NOTICE, isCaptureKey, useCaptureShield } from "./captureShield";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };

ok("PrintScreen is a screenshot key", isCaptureKey({ key: "PrintScreen" }) && isCaptureKey({ code: "PrintScreen" }));
ok("Win + Shift + S is one (Snipping Tool)", isCaptureKey({ metaKey: true, shiftKey: true, code: "KeyS", key: "S" }));
ok("Cmd + Shift + 3, 4 and 5 are (the Mac's), read by code since Shift changes the key", ["Digit3", "Digit4", "Digit5"].every((code) => isCaptureKey({ metaKey: true, shiftKey: true, code, key: "#" })));
ok("ordinary typing is not", !isCaptureKey({ key: "s", code: "KeyS" }) && !isCaptureKey({ key: "3", code: "Digit3" }) && !isCaptureKey({ metaKey: true, code: "KeyS" }) && !isCaptureKey({ shiftKey: true, code: "KeyS" }) && !isCaptureKey({ metaKey: true, shiftKey: true, code: "Digit6" }) && !isCaptureKey({}));
ok("the hold is a few seconds and the notice says what happened", CAPTURE_HOLD_MS >= 2000 && CAPTURE_HOLD_MS <= 10000 && /not permitted/.test(CAPTURE_NOTICE));

let covered: boolean | null = null;
const Probe = () => { covered = useCaptureShield(); return null; };
renderToStaticMarkup(createElement(Probe));
ok("on the server the picture is not covered (the page works it out when it is there)", covered === false);

console.log(`captureShield: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
