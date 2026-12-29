// src/StepUpDoor.selftest.tsx
// Run: npx tsx src/StepUpDoor.selftest.tsx
// The door as it is drawn: closed (only the glass card, nothing of the page), open (the page, no card), and the developer's question about where the code goes.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StepUpDoor, lookResult, askStepUpAhead, takeStepUpAhead } from "./StepUpDoor";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const h = (el: React.ReactElement) => renderToStaticMarkup(el).replace(/<!-- -->/g, "");
const Page = () => <p data-page="secret">THE PAGE</p>;

const prod = h(<StepUpDoor endpoint="/api/step-up" scope="admin" initialGate="needed" initialChoice={{ asked: false, registeredMasked: "XXXXXX0001", developerMasked: null }}><Page /></StepUpDoor>);
ok("closed: the glass card is drawn and NOTHING of the page (it cannot send a request)", /gotp-card/.test(prod) && /Send me a code/.test(prod) && !/THE PAGE/.test(prod) && !/data-page/.test(prod));
ok("in production no question about the number, and no developer number anywhere", !/data-stepup-sendto/.test(prod) && !/developer/i.test(prod));
const devr = h(<StepUpDoor endpoint="/api/step-up" scope="admin" initialGate="needed" initialChoice={{ asked: true, registeredMasked: "XXXXXX0001", developerMasked: "XXXXXX0002" }}><Page /></StepUpDoor>);
ok("on a developer's machine the question is there, with the two numbers MASKED, the number on record chosen first", /data-stepup-sendto/.test(devr) && /The number on record \(XXXXXX0001\)/.test(devr) && /The developer(?:'|&#x27;)s own number \(XXXXXX0002\)/.test(devr) && /checked=""[^>]*value="registered"/.test(devr) && !/checked=""[^>]*value="developer"/.test(devr));
const mail = h(<StepUpDoor endpoint="/api/step-up" scope="admin" initialGate="needed" initialChoice={{ asked: true, registeredMasked: null, developerMasked: null, fixedMasked: "m•••@example.com", sailMasked: "R•••@sail.in" }}><Page /></StepUpDoor>);
ok("with a SAIL e-mail and the administrator's e-mail the two are listed, masked, the SAIL one first and chosen", /Your SAIL e-mail \(R•••@sail\.in\)/.test(mail) && /The admin(?:'|&#x27;)s e-mail \(m•••@example\.com\)/.test(mail) && /checked=""[^>]*value="sail"/.test(mail) && !/checked=""[^>]*value="fixed"/.test(mail) && mail.indexOf("Your SAIL e-mail") < mail.indexOf("The admin") && !/developer/i.test(mail) && !/The code is sent to/.test(mail));
const fixedOnly = h(<StepUpDoor endpoint="/api/step-up" scope="admin" initialGate="needed" initialChoice={{ asked: false, registeredMasked: null, developerMasked: null, fixedMasked: "m•••@example.com", sailMasked: null }}><Page /></StepUpDoor>);
ok("with no SAIL e-mail on record nothing is asked; the card says where the code goes", !/data-stepup-sendto/.test(fixedOnly) && /The code is sent to m•••@example\.com/.test(fixedOnly));
const open = h(<StepUpDoor endpoint="/api/step-up" scope="admin" initialGate="open"><Page /></StepUpDoor>);
ok("open: the page is drawn and the card is not", /THE PAGE/.test(open) && !/gotp-card/.test(open) && !/hidden=""/.test(open));
const checking = h(<StepUpDoor endpoint="/api/step-up" scope="admin" initialGate="checking"><Page /></StepUpDoor>);
ok("while the first look is being taken: neither the page nor the card, only a short word", !/THE PAGE/.test(checking) && !/gotp-card/.test(checking) && /Checking/.test(checking));
const words = h(<StepUpDoor endpoint="/e" scope="s" initialGate="needed" sendText="Only the HOD." sendNote="Own note"><Page /></StepUpDoor>);
ok("the app's own words reach the card", /Only the HOD\./.test(words) && /Own note/.test(words));

// what a look at the server does to the door (it runs every 30 s and when the window returns to the front)
const notYet = { ok: true, status: 200, required: true, verified: false };
ok("A CODE SCREEN WAITING FOR ITS DIGITS IS NOT THROWN AWAY by a look that says 'not yet passed'", lookResult("needed", notYet) === "keep");
ok("the first look, or a pass that ran out while the page was open, shows the send screen", lookResult("checking", notYet) === "lock" && lookResult("open", notYet) === "lock");
ok("a good pass (or no code required) opens the page from any state", (["checking", "needed", "open"] as const).every((g) => lookResult(g, { ok: true, status: 200, verified: true }) === "open" && lookResult(g, { ok: true, status: 200, required: false }) === "open"));
ok("no answer, a passing fault or a rate limit leave the screen as it is; the refusals (not signed in, not authorised) send back with a message", lookResult("needed", { ok: false, status: 0 }) === "keep" && lookResult("needed", { ok: false, status: 429 }) === "keep" && lookResult("open", { ok: false, status: 500 }) === "keep" && lookResult("needed", { ok: false, status: 403 }) === "lock_error" && lookResult("open", { ok: false, status: 401 }) === "lock_error");
ok("a first look that fails with a fault shows the send screen with its message (never stays on 'Checking')", lookResult("checking", { ok: false, status: 500 }) === "lock_error");

// ---- the head start for the first look (my request, 2026-12-29) ----
const realFetch = globalThis.fetch;
let asked = 0, goodReply = true;
globalThis.fetch = (async () => { asked++; return goodReply ? new Response(JSON.stringify({ required: true, verified: false, choice: { asked: true } }), { status: 200 }) : new Response("{}", { status: 500 }); }) as typeof fetch;
(async () => {
  askStepUpAhead("/e", "s", 1000); askStepUpAhead("/e", "s", 5000);
  ok("asking ahead twice within 20 seconds asks the server once", asked === 1);
  const a = await takeStepUpAhead("/e", "s", 30_000);
  ok("the answer asked ahead is handed over, with its body", !!a && a.ok && (a.body as { required?: boolean }).required === true);
  ok("and only once: the second take finds nothing, so a later look asks the server itself", (await takeStepUpAhead("/e", "s", 30_000)) === null);
  askStepUpAhead("/e", "s", 1000);
  ok("an answer older than 60 seconds is thrown away", (await takeStepUpAhead("/e", "s", 1000 + 61_000)) === null);
  askStepUpAhead("/e", "s", 100_000);
  ok("after 20 seconds a new head start is asked for again", asked === 3);
  await takeStepUpAhead("/e", "s", 100_000);
  goodReply = false; askStepUpAhead("/e", "s", 200_000);
  ok("an answer that was not good (a fault, a refusal) is never used", (await takeStepUpAhead("/e", "s", 200_000)) === null);
  ok("the head start is per door: another scope does not take it", (askStepUpAhead("/e", "other", 300_000), (await takeStepUpAhead("/e", "s", 300_000)) === null));
  globalThis.fetch = realFetch;
  console.log(`StepUpDoor selftest: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
