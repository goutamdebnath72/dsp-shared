// src/DateField.selftest.tsx
// Run: npm test      (or: npx tsx src/DateField.selftest.tsx)
//
// The date field's rules, without a browser: the button closes an open calendar and opens a closed one, the field is still a date input with its limits, the browser's own icon is hidden (the button replaces it), the button says what it does and whether the calendar is open,
// a disabled or read-only field has a button that does nothing, and nothing in it depends on the app (no Tailwind class, no icon library).
// The calendar it opens is the shared one (calendar.selftest.tsx); the real clicking (open, press again, closed, a day picked, Escape, an outside press) was checked in Chrome with a script.

import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import DateField, { calendarAction, DATE_FIELD_BUTTON_REM } from "./DateField";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const noop = () => undefined;

ok("a closed calendar is opened by the button", calendarAction(false) === "open");
ok("an open calendar is closed by the button (the second press closes it)", calendarAction(true) === "close");

const html = renderToStaticMarkup(<DateField id="mb-x" label="Memo date calendar" min="2026-06-01" max="2026-12-05" value="2026-12-01" className="app-look" onChange={noop} data-emp-field="x" aria-invalid />);
ok("it is still the browser's date input, with its value, its earliest and its latest day", /<input[^>]*id="mb-x"[^>]*type="date"/.test(html) && /min="2026-06-01"/.test(html) && /max="2026-12-05"/.test(html) && /value="2026-12-01"/.test(html));
ok("the app's own look and every other input attribute reach the input", /class="app-look"/.test(html) && /data-emp-field="x"/.test(html) && /aria-invalid="true"/.test(html));
ok("the browser's own calendar icon is hidden by the field's style block, so there is one icon and it is the button's", /::-webkit-calendar-picker-indicator\{display:none\}/.test(html));
ok("the button is a real button (it never submits a form), is named for the screen reader, and starts closed (aria-expanded false) and tied to its input", /<button[^>]*type="button"/.test(html) && /aria-label="Memo date calendar"/.test(html) && /aria-expanded="false"/.test(html) && /aria-controls="mb-x"/.test(html));
ok("room is kept on the right of the field for the button, in rem, equal to the button's width", new RegExp(`padding-inline-end:${DATE_FIELD_BUTTON_REM.normal}rem!important`).test(html) && new RegExp(`width:${DATE_FIELD_BUTTON_REM.normal}rem`).test(html));

const small = renderToStaticMarkup(<DateField id="s" value="" onChange={noop} compact />);
ok("a compact field has its own, narrower button and less room reserved", /dsp-date-field-compact/.test(small) && new RegExp(`dsp-date-field-compact>button\\{width:${DATE_FIELD_BUTTON_REM.compact}rem`).test(small));
const off = renderToStaticMarkup(<DateField id="d" value="" onChange={noop} disabled />);
ok("a disabled field has a disabled button (it cannot open a calendar for a field that cannot change)", /<button[^>]*disabled/.test(off) && /<input[^>]*disabled/.test(off));
const ro = renderToStaticMarkup(<DateField id="r" value="2026-12-01" onChange={noop} readOnly />);
ok("a read-only field has a disabled button too", /<button[^>]*disabled/.test(ro));

const src = readFileSync(new URL("./DateField.tsx", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
ok("nothing in it depends on the app: it imports only React and the package's own calendar window, and uses no Tailwind class name or icon library", /from "react"|from 'react'/.test(src) && !/lucide|@mui|tailwind/i.test(src) && (src.match(/^import /gm) ?? []).length === 2 && /from "\.\/CalendarPopover"/.test(src));

console.log(`DateField selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
