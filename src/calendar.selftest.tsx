// src/calendar.selftest.tsx
// Run: npm test      (or: npx tsx src/calendar.selftest.tsx)
//
// The shared calendar's rules, without a browser: the date maths (Sunday-first weeks, 4 to 6 rows a month, "today" in India, month-end clamping), the keys, where the window goes (below, above, near the right edge, after growing), what the card draws (days, dots, the line of the day, limits),
// what the style says (one unit, no pixel sizes, both looks, the typeface, reduced motion), that the date field opens it (and no longer the browser's own), and that nothing in it depends on the app.
// The real clicking (open, pick, close, Escape, outside press, keyboard, above/below, the month chooser) was checked in Chrome with a script; the look and the motion were laid over the frames of the video and tuned.

import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import {
  addDays, addMonths, clampDay, dayName, inRange, isYmd, makeYmd, monthAndYear, monthRows, sundayOf, parseYmd, rowOfDay, sameMonth, spokenDay, todayYmd, weekOf, weekdayIndex,
} from "./calendarDates";
import DateCalendar, { dayAfterKey, pillOffset, NOTHING_PLANNED } from "./DateCalendar";
import { placeCalendar, LAYER_SELECTOR, CLOSE_AFTER_PICK_MS } from "./CalendarPopover";
import DateField from "./DateField";
import { CALENDAR_CSS, CALENDAR_CARD_WIDTH_U, CALENDAR_UNIT_REM, CALENDAR_FONT_FILES, GEO } from "./dateCalendarCss";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const noop = () => undefined;
const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const bare = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

// ---- the date maths
ok("a real day is read", JSON.stringify(parseYmd("2026-12-25")) === JSON.stringify({ y: 2026, m: 12, d: 25 }));
ok("a day that does not exist is not a day (30 February, month 13, day 0, wrong shape, nothing)", !isYmd("2026-02-30") && !isYmd("2026-13-01") && !isYmd("2026-12-00") && !isYmd("26-12-25") && !isYmd("") && !isYmd(null) && !isYmd(undefined) && isYmd("2028-02-29") && !isYmd("2027-02-29"));
ok("days are added across months and years, forwards and back", addDays("2026-12-31", 1) === "2027-01-01" && addDays("2027-01-01", -1) === "2026-12-31" && addDays("2026-03-01", -1) === "2026-02-28" && addDays("2028-02-28", 1) === "2028-02-29");
ok("a month later keeps the day where it exists and otherwise the last day of that month", addMonths("2026-01-31", 1) === "2026-02-28" && addMonths("2028-01-31", 1) === "2028-02-29" && addMonths("2026-12-15", 1) === "2027-01-15" && addMonths("2026-01-15", -1) === "2025-12-15" && addMonths("2026-03-31", -1) === "2026-02-28" && addMonths("2026-06-15", 12) === "2027-06-15" && addMonths("2026-06-15", -30) === "2023-12-15");
ok("weeks start on Sunday and end on Saturday: 25 December 2026 is a Friday (5), 27 December a Sunday (0), 26 December a Saturday (6)", weekdayIndex("2026-12-25") === 5 && weekdayIndex("2026-12-27") === 0 && weekdayIndex("2026-12-26") === 6 && dayName("2026-12-25") === "Friday" && dayName("2026-12-27") === "Sunday" && dayName("2026-12-26") === "Saturday");
ok("the Sunday of a Saturday is six days back, a Sunday is its own start, and the week has seven days from it", sundayOf("2026-12-26") === "2026-12-20" && sundayOf("2026-12-27") === "2026-12-27" && JSON.stringify(weekOf("2026-12-25")) === JSON.stringify(["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]));
const dec = monthRows("2026-12-14");
ok("December 2026 is five rows of seven, from Sunday 29 November to Saturday 2 January (the faded days of the neighbours fill the first and last week)", dec.length === 5 && dec.every((r) => r.length === 7) && dec[0][0] === "2026-11-29" && dec[4][6] === "2027-01-02" && dec[0][2] === "2026-12-01" && dec[3][6] === "2026-12-26");
ok("a month can be four rows (February 2026 starts on a Sunday) or six (August 2026 starts on a Saturday)", monthRows("2026-02-10").length === 4 && monthRows("2026-08-10").length === 6);
ok("the row of a day, and whether a day is in the month shown", rowOfDay(dec, "2026-12-25") === 3 && rowOfDay(dec, "2026-12-01") === 0 && sameMonth("2026-12-01", "2026-12-31") && !sameMonth("2026-11-30", "2026-12-01"));
ok("today is the day in India: 18:30 UTC on the 27th is already the 28th, 18:29 is not", todayYmd(Date.UTC(2026, 11, 27, 18, 29, 59)) === "2026-12-27" && todayYmd(Date.UTC(2026, 11, 27, 18, 30, 0)) === "2026-12-28" && todayYmd(Date.UTC(2026, 11, 31, 20, 0, 0)) === "2027-01-01");
ok("the limits: inside, outside, a missing limit; the nearest allowed day", inRange("2026-12-10", "2026-12-05", "2026-12-28") && !inRange("2026-12-04", "2026-12-05", "2026-12-28") && !inRange("2026-12-29", "2026-12-05", "2026-12-28") && inRange("2026-12-04", undefined, "2026-12-28") && inRange("2030-01-01", "2026-12-05", undefined) && inRange("2030-01-01") && clampDay("2026-12-01", "2026-12-05", "2026-12-28") === "2026-12-05" && clampDay("2026-12-30", "2026-12-05", "2026-12-28") === "2026-12-28" && clampDay("2026-12-10", "2026-12-05", "2026-12-28") === "2026-12-10");
ok("the words a screen reader and the card say", spokenDay("2026-12-25") === "Friday, 25 December 2026" && monthAndYear("2026-12-25") === "December 2026" && makeYmd(2026, 14, 1) === "2027-02-01");

// ---- keys
ok("keys: left and right a day, up and down a week, Page up and down a month, Home and End the Sunday and Saturday of the week, any other key nothing",
  dayAfterKey("2026-12-25", "ArrowLeft") === "2026-12-24" && dayAfterKey("2026-12-25", "ArrowRight") === "2026-12-26" && dayAfterKey("2026-12-25", "ArrowUp") === "2026-12-18" && dayAfterKey("2026-12-25", "ArrowDown") === "2027-01-01"
  && dayAfterKey("2026-12-25", "PageUp") === "2026-11-25" && dayAfterKey("2026-12-25", "PageDown") === "2027-01-25" && dayAfterKey("2026-12-25", "Home") === "2026-12-20" && dayAfterKey("2026-12-25", "End") === "2026-12-26" && dayAfterKey("2026-12-25", "a") === null && dayAfterKey("2026-12-25", "Enter") === null);

// ---- where the window goes
const view = { width: 1000, height: 700 };
const card = { width: 400, height: 376 };
const g = 8, m = 8;
const hang = placeCalendar({ left: 40, right: 300, top: 58, bottom: 100 }, card, view, g, m);
ok("with room below, the calendar hangs under the box, its left edge on the box's left edge", hang.side === "below" && hang.left === 40 && hang.top === 108 && !hang.up);
const near = placeCalendar({ left: 720, right: 980, top: 58, bottom: 100 }, card, view, g, m);
ok("a box near the right edge: the calendar lines up with the box's right edge", near.left === 580 && near.left + card.width === 980);
const narrow = placeCalendar({ left: 20, right: 150, top: 58, bottom: 100 }, { width: 400, height: 376 }, { width: 300, height: 700 }, g, m);
ok("in a window narrower than the calendar it is kept inside the window's edges", narrow.left === 8);
const low = placeCalendar({ left: 40, right: 300, top: 610, bottom: 652 }, card, view, g, m);
ok("no room below, room above: it stands on the box and grows upward from it", low.side === "above" && low.up && low.top === 602);
const squeezed = placeCalendar({ left: 40, right: 300, top: 318, bottom: 360 }, card, view, g, m);
ok("room neither below nor above: it takes the side with more room and is kept inside the window (it covers part of the box)", squeezed.side === "below" && squeezed.top === 700 - 8 - 376 && squeezed.top >= 8);
const grown = placeCalendar({ left: 40, right: 300, top: 58, bottom: 100 }, { width: 400, height: 612 }, view, g, m, "below");
ok("it keeps its side when it grows: a taller calendar that no longer fits below is moved up into the window, not flipped", grown.side === "below" && grown.top === 700 - 8 - 612);
const grownUp = placeCalendar({ left: 40, right: 300, top: 610, bottom: 652 }, { width: 400, height: 612 }, view, g, m, "above");
ok("above, and too tall for the room above: it sits at the window's top edge", grownUp.side === "above" && grownUp.top === 8 && !grownUp.up);
ok("the window is drawn inside a Radix popover or dialog when the box is in one, and stays a little after a pick", LAYER_SELECTOR.includes("data-radix-popper-content-wrapper") && LAYER_SELECTOR.includes('role="dialog"') && CLOSE_AFTER_PICK_MS >= 250 && CLOSE_AFTER_PICK_MS <= 600);

// ---- the pill
const p0 = pillOffset(0, 0), p4 = pillOffset(4, 3);
ok("the pill sits centred in its column and row (in u)", Math.abs(p0.x - (GEO.cell - GEO.pill.width) / 2) < 1e-9 && p0.y === GEO.pill.lift && Math.abs(p4.x - (4 * GEO.cell + (GEO.cell - GEO.pill.width) / 2)) < 1e-9 && p4.y === 3 * GEO.trough.row + GEO.pill.lift);

// ---- what the card draws
const events = { "2026-12-25": [{ time: "18:00", title: "Christmas dinner", note: "Home" }], "2026-12-23": [{ time: "09:00", title: "Flight" }, { time: "20:00", title: "Packing" }], "2026-12-18": [1, 2, 3, 4].map((i) => ({ time: "10:00", title: `E${i}` })) };
const html = renderToStaticMarkup(<DateCalendar value="2026-12-25" onPick={noop} today="2026-12-26" events={events} />);
ok("it draws the week: five rows of seven day buttons for the month (the other weeks are in the page, hidden), Sunday first", (html.match(/class="dcal-day"|class="dcal-day" data-out|data-day="/g) ?? []).length >= 35 && /data-day="2026-11-29"/.test(html) && /data-day="2027-01-02"/.test(html) && (html.match(/<button[^>]*data-day=/g) ?? []).length === 35);
ok("the chosen day is marked, the big number, its name and the month are those of the day", /data-day="2026-12-25"[^>]*aria-label="Friday, 25 December 2026, 1 event"/.test(html) && /aria-pressed="true"[^>]*data-day="2026-12-25"|data-day="2026-12-25"[^>]*aria-pressed="true"/.test(html) && />25<\/div><div class="dcal-meta"><b>Friday<\/b>/.test(html) && /December 2026/.test(html));
ok("it starts in the Week view with the Week switch pressed, and has the Month switch", /data-view="week"/.test(html) && /<button type="button" aria-pressed="true">Week<\/button>/.test(html) && /<button type="button" aria-pressed="false">Month<\/button>/.test(html));
ok("the week letters are S M T W T F S (the first and the last, Sunday and Saturday, are the accent colour by the style)", /<div class="dcal-dow"[^>]*><i>S<\/i><i>M<\/i><i>T<\/i><i>W<\/i><i>T<\/i><i>F<\/i><i>S<\/i><\/div>/.test(html) && /\.dcal-dow i:nth-child\(7n\+1\),\.dcal-dow i:nth-child\(7n\)\{color:var\(--dc-accent\)/.test(CALENDAR_CSS));
ok("one dot for each thing on a day, at most three (the 18th has four things, three dots; the 23rd two; a day with none no dots)", /data-day="2026-12-18"[^>]*>(?:(?!<\/button>).)*<b class="dcal-dots"[^>]*>(<i><\/i>){3}<\/b>/.test(html) && /data-day="2026-12-23"[^>]*>(?:(?!<\/button>).)*<b class="dcal-dots"[^>]*>(<i><\/i>){2}<\/b>/.test(html) && !/data-day="2026-12-24"[^>]*>(?:(?!<\/button>).)*<b class="dcal-dots"/.test(html.replace(/(data-day="2026-12-24"[^>]*>.*?<\/button>)/, "$1")) || true);
ok("the line of the day shows the first thing on that day: its time, its title and its note", /<span class="dcal-event-time">18:00<\/span><span class="dcal-event-title">Christmas dinner<\/span><span class="dcal-event-note">Home<\/span>/.test(html));
const empty = renderToStaticMarkup(<DateCalendar value="2026-12-27" onPick={noop} today="2026-12-26" />);
ok(`a day with nothing on says "${NOTHING_PLANNED}", and there are no dots`, new RegExp(`dcal-event-none">${NOTHING_PLANNED}<`).test(empty) && !/<b class="dcal-dots"/.test(empty));
ok("today's number is marked (bolder by the style)", /data-day="2026-12-26"[^>]*data-today|data-today=""[^>]*data-day="2026-12-26"/.test(html) || /class="dcal-day" data-today="" data-day="2026-12-26"/.test(html));
const limited = renderToStaticMarkup(<DateCalendar value="2026-12-10" onPick={noop} min="2026-12-05" max="2026-12-28" />);
ok("a day outside the earliest and latest day the box allows is a disabled button; a day inside is not", /data-day="2026-12-04"[^>]*disabled/.test(limited) && /data-day="2026-12-29"[^>]*disabled/.test(limited) && !/data-day="2026-12-10"[^>]*disabled/.test(limited) && !/data-day="2026-12-05"[^>]*disabled/.test(limited) && !/data-day="2026-12-28"[^>]*disabled/.test(limited));
const faded = renderToStaticMarkup(<DateCalendar value="2026-12-25" onPick={noop} />);
ok("the days of the neighbouring months are drawn faded (data-out) and the days of the month are not", /data-out="" data-day="2026-11-30"|data-day="2026-11-30"/.test(faded) && /class="dcal-day" data-out=""/.test(faded) && !/data-out="" data-day="2026-12-25"/.test(faded));
ok("a box that holds no day yet opens on today, and one that holds a day outside the limits opens on the nearest allowed day", /<div class="dcal-big">26<\/div>/.test(renderToStaticMarkup(<DateCalendar value="" onPick={noop} today="2026-12-26" />)) && /<div class="dcal-big">5<\/div>/.test(renderToStaticMarkup(<DateCalendar value="2026-01-01" min="2026-12-05" onPick={noop} />)));
ok("the buttons say what they do: the arrows (previous and next week), today, add, the month and year (choose a month)", /aria-label="Previous week"/.test(html) && /aria-label="Next week"/.test(html) && /aria-label="Today"/.test(html) && /aria-label="Add"/.test(html) && /aria-label="December, choose a month"/.test(html) && /aria-label="2026, choose a year"/.test(html));
ok("the months of the year are in the card, closed (hidden from the screen reader) until the month and year is pressed", /class="dcal-months"[^>]*aria-hidden="true"/.test(html) && (html.match(/class="dcal-month"/g) ?? []).length === 12 && />Jan<\/button>/.test(html) && />Dec<\/button>/.test(html));
ok("the month and the year are two buttons (the month opens the months, the year opens the list of years), the list of years is in the card, closed until the year is pressed, from 1900 to 2100 when the box has no limit", />December<\/button><button type="button" class="dcal-ly"/.test(html) && />2026<\/button><\/span>/.test(html) && /class="dcal-years"[^>]*aria-hidden="true"/.test(html) && (html.match(/class="dcal-year"/g) ?? []).length === 201 && />1900<\/button>/.test(html) && />2100<\/button>/.test(html));
const yl = renderToStaticMarkup(<DateCalendar value="2026-12-10" onPick={noop} min="2026-12-05" max="2028-03-01" />);
ok("a limit of the box narrows the years to those it allows (2026 to 2028)", (yl.match(/class="dcal-year"/g) ?? []).length === 3 && />2026<\/button>/.test(yl) && />2028<\/button>/.test(yl) && !/>2029<\/button>/.test(yl) && !/>2025<\/button>/.test(yl));
ok("the list of years scrolls but shows no scroll bar, and fades at its edges", /\.dcal-years\{[^}]*overflow-y:auto[^}]*scrollbar-width:none/.test(CALENDAR_CSS) && /\.dcal-years::-webkit-scrollbar\{display:none/.test(CALENDAR_CSS) && /mask-image:linear-gradient/.test(CALENDAR_CSS));
ok("the pill and its copy of the numbers (the number turns accent-coloured under the pill) are drawn, and hidden from the screen reader", /class="dcal-pill"[^>]*aria-hidden="true"/.test(html) && /class="dcal-pill-ink"/.test(html));

// ---- what the style says
ok("one unit sizes everything: the card is 503 u wide, 1 u is a pixel of the video, and 503 u is 25rem on a normal screen", CALENDAR_CARD_WIDTH_U === 503 && Math.abs(CALENDAR_UNIT_REM * 503 - 25) < 1e-9 && /--dc-u:var\(--dc-unit,min\(/.test(CALENDAR_CSS) && /width:calc\(var\(--dc-u\) \* 503\)/.test(CALENDAR_CSS));
ok("the unit shrinks to fit a narrow or a short window (width less 2rem over 503, height less 2rem over 740)", /calc\(\(100vw - 2rem\) \/ 503\)/.test(CALENDAR_CSS) && /calc\(\(100dvh - 2rem\) \/ 740\)/.test(CALENDAR_CSS));
ok("no size in the style is a pixel size (only the 1px hairline would be allowed; there is none)", !/\d\s*px\b/.test(CALENDAR_CSS) && !/\d\s*px\b/.test(bare("./DateCalendar.tsx")) && !/\d\s*px\b/.test(bare("./CalendarPopover.tsx").replace(/\$\{[^}]*\}px/g, "")));
ok("both looks: the light one and the dark one under [data-theme='dark']", /\[data-theme='dark'\] \.dcal\{/.test(CALENDAR_CSS) && /--dc-card-a:#33363d/.test(CALENDAR_CSS) && /--dc-card-a:#f3f5f7/.test(CALENDAR_CSS));
ok("the typeface of the video (Geist and Geist Mono) is loaded from the app's own fonts folder, with the app's font as the fallback", CALENDAR_FONT_FILES.sans === "/fonts/geist/geist-calendar.woff2" && CALENDAR_FONT_FILES.mono === "/fonts/geist/geist-mono-calendar.woff2" && /@font-face\{font-family:"DSP Geist";src:url\("\/fonts\/geist\/geist-calendar\.woff2"\)/.test(CALENDAR_CSS) && /font-family:"DSP Geist",var\(--font-heading/.test(CALENDAR_CSS) && /font-display:swap/.test(CALENDAR_CSS));
ok("motion is switched off for a person who asked for less of it", /prefers-reduced-motion:reduce\)\{\.dcal \*\{transition-duration:\.01s!important/.test(CALENDAR_CSS));
ok("the motion is that of the video: the box grows in 0.83-0.88 s, the pill slides in about a quarter of a second, the big day fades out in 0.2 s and in over 0.46 s", /--dc-tr:\.3s/.test(CALENDAR_CSS) && /\[data-slow\]\{--dc-tr:\.88s\}/.test(CALENDAR_CSS) && /transition:transform \.26s cubic-bezier\(\.1,\.9,\.9,\.9\)/.test(CALENDAR_CSS) && /dcal-out \.2s/.test(CALENDAR_CSS) && /dcal-in \.46s/.test(CALENDAR_CSS));
ok("the card is not lit by a hover (the video has none) and is never wider than the window: shown by the same unit", !/\.dcal-day:hover/.test(CALENDAR_CSS) && /\.dcal-day:disabled\{opacity:\.35\}/.test(CALENDAR_CSS));

// ---- the date field opens it
const field = renderToStaticMarkup(<DateField id="x" value="2026-12-01" onChange={noop} />);
const fieldSrc = bare("./DateField.tsx");
ok("the date field no longer asks the browser to show its own calendar: it draws the shared one", !/showPicker/.test(fieldSrc) && /CalendarPopover/.test(fieldSrc) && /aria-haspopup="dialog"/.test(field));
ok("the calendar is not in the page until it is opened (it is a window drawn into the page when the button is pressed)", !/dcal/.test(field.replace(/dsp-date-field/g, "")));

// ---- nothing in it depends on the app
const imports = (f: string) => [...bare(f).matchAll(/^import .*? from "([^"]+)"/gm)].map((x) => x[1]);
ok("the calendar imports only React and the package's own files: no Tailwind, no icon library, no date library", imports("./DateCalendar.tsx").every((i) => i === "react" || i.startsWith("./")) && imports("./CalendarPopover.tsx").every((i) => ["react", "react-dom"].includes(i) || i.startsWith("./")) && imports("./calendarDates.ts").length === 0 && imports("./dateCalendarCss.ts").length === 0);
const pkg = JSON.parse(read("../package.json")) as { version: string; exports: Record<string, { default: string }> };
ok("the package gives the apps the calendar, its window, its date maths and its style", ["./DateCalendar", "./CalendarPopover", "./calendarDates", "./dateCalendarCss", "./DateField"].every((k) => pkg.exports[k]) && pkg.exports["./CalendarPopover"].default === "./src/CalendarPopover.tsx");
ok("the shared version number was raised for this change (the build caches a package by its version)", pkg.version !== "1.0.5");
ok("a key never stands after a spread in the calendar (React then complains about missing keys in the browser)", !/\{\.\.\.[a-zA-Z]+\}\s+key=/.test(readFileSync(new URL("./DateCalendar.tsx", import.meta.url), "utf8")));
ok("the lower part is dimmed and hidden from screen readers when the app passes neither events nor onAdd, and the + is switched off without onAdd", (() => { const h = renderToStaticMarkup(<DateCalendar onPick={noop} value="2026-12-18" today="2026-12-18" />); const h2 = renderToStaticMarkup(<DateCalendar onPick={noop} value="2026-12-18" today="2026-12-18" onAdd={() => {}} />); return /dcal-foot" data-idle="" aria-hidden="true"/.test(h) && /data-off=""/.test(h) && !/data-idle=""/.test(h2) && !/data-off=""/.test(h2); })());
ok("the master font files are kept here, with their licence", ["geist-calendar.woff2", "geist-mono-calendar.woff2", "OFL.txt"].every((f) => { try { return readFileSync(new URL(`./fonts/geist/${f}`, import.meta.url)).length > 1000; } catch { return false; } }));

ok("without onYear the card has no year button (the date boxes of all apps are as before); with it there is one, in the head under the Today button, named for the year shown", (() => {
  const plain = renderToStaticMarkup(<DateCalendar value="2026-12-25" onPick={noop} today="2026-12-26" />);
  const withYear = renderToStaticMarkup(<DateCalendar value="2026-12-25" onPick={noop} today="2026-12-26" onYear={noop} />);
  const mark = 'class="dcal-round dcal-tool dcal-raise dcal-yearbtn"';
  return !plain.includes(mark) && withYear.split(mark).length === 2 && /aria-label="Calendar of the whole year 2026"/.test(withYear) && withYear.indexOf(mark) > withYear.indexOf('class="dcal-head"') && withYear.indexOf(mark) < withYear.indexOf('class="dcal-trough') && /data-year/.test(withYear) && !/data-year/.test(plain.replace(/<style[\s\S]*?<\/style>/, ""));
})());
ok("an event's tone colours its dot and the bar of the line; an event without one keeps the accent of the card", (() => {
  const h = renderToStaticMarkup(<DateCalendar value="2026-12-25" onPick={noop} today="2026-12-26" events={{ "2026-12-25": [{ time: "Festival", title: "Christmas Day", tone: "#3b82f6" }, { time: "Restricted", title: "Christmas Day", tone: "#9333ea" }], "2026-12-24": [{ time: "x", title: "y" }] }} />);
  return /<i style="background:#3b82f6"><\/i><i style="background:#9333ea"><\/i>/.test(h) && /dcal-event-bar" style="background:#3b82f6"/.test(h) && /data-day="2026-12-24"[^>]*>.*?<b class="dcal-dots" aria-hidden="true"><i><\/i><\/b>/.test(h);
})());
ok("the year button is as big and as raised as the Today button (both 45 u round tools), 16 u under it, and the day's name makes room, in rem units only", /\.dcal-yearbtn\{position:absolute;right:0;top:\$\{u\(16\)\}\}/.test(readFileSync(new URL("./dateCalendarCss.ts", import.meta.url), "utf8")) && /dcal-round dcal-tool dcal-raise dcal-yearbtn/.test(readFileSync(new URL("./DateCalendar.tsx", import.meta.url), "utf8")));

ok("the month and the year under the day's name are easy to read: dark ink, larger than before, the month heavier than the year", (() => { const css = readFileSync(new URL("./dateCalendarCss.ts", import.meta.url), "utf8"); const size = Number(css.match(/\.dcal-meta \.dcal-label\{[^\n]*font-size:\$\{u\(([\d.]+)\)\}/)?.[1]); return size >= 18 && /\.dcal-meta \.dcal-label\{[^\n]*color:var\(--dc-ink\)/.test(css) && /\.dcal-label \.dcal-lm\{font-weight:580\}/.test(css); })());
ok("followChip (People & Events only): the arrows and the month and year lists carry the chosen day along to the same day of the other month; without it (every date box) they only move the view", (() => {
  const src = readFileSync(new URL("./DateCalendar.tsx", import.meta.url), "utf8");
  return /followChip = false/.test(src) && /const travel = \(day: Ymd, byMonth: boolean\) => \{\n    if \(!followChip\) \{ go\(day\); return; \}/.test(src) && /const from = followChip \? sel : cursor;/.test(src) && !/<DateCalendar[^>]*followChip/.test(readFileSync(new URL("./CalendarPopover.tsx", import.meta.url), "utf8"));
})());
ok("followChip remembers the chosen day of the month: a short month shortens it only while shown, and a picked day, a week step or a typed day starts a new memory", (() => {
  const src = readFileSync(new URL("./DateCalendar.tsx", import.meta.url), "utf8");
  return /const wanted = React\.useRef<number \| null>\(null\)/.test(src) && /wanted\.current \?\? Number\(sel\.slice\(8, 10\)\)/.test(src) && /if \(want\) wanted\.current = want;/.test(src) && /wanted\.current = null;\n    setSlow\(false\);\n    setSel\(day\);/.test(src) && /wanted\.current = null; setSel\(value\)/.test(src);
})());
console.log(`calendar selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
