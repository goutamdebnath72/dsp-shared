// src/login/login.lock.selftest.ts   (dsp-shared)
// Run: npm test      (or: npx tsx src/login/login.lock.selftest.ts, from the dsp-shared folder)
// THE SIGN-IN CARD IS LOCKED (approved 2026-12-05; IMS's and ESS's sign-in pages both show it; moved here from the two apps on 2026-12-10 with its look unchanged).
// This records a fingerprint of every class and style of the round card (NeuLoginCard and its parts) and of its own stylesheet, neu-login.css. The two PAGES that carry it are locked in their own apps (IMS lib/login.lock.test.ts, ESS src/app/login.lock.selftest.ts).
// A deliberate change is accepted by pasting the new fingerprint (the failure message prints it) into LOCKED_FINGERPRINT, in the same edit as the change.
import { fingerprintOf } from "../lockFingerprint";

const LOCKED_FINGERPRINT = "ee6d9bf8ce8ca297";

const TSX = [
  "src/login/NeuLoginCard.tsx",
  "src/login/NeuField.tsx",
  "src/login/NeuTick.tsx",
  "src/login/SailLogoBadge.tsx",
];
const CSS_FILES = ["src/login/neu-login.css"];

const now = fingerprintOf(TSX, { cssFiles: CSS_FILES, withCx: true });
if (now !== LOCKED_FINGERPRINT) {
  console.log(`FAIL the sign-in card is exactly as approved (locked ${LOCKED_FINGERPRINT}; now ${now}). If the change was deliberate, set LOCKED_FINGERPRINT to "${now}" in this file.`);
  console.log("0 passed, 1 failed");
  process.exit(1);
}
console.log("sign-in lock selftest: 1 passed, 0 failed");
