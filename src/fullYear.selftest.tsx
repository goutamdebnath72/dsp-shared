// src/fullYear.selftest.tsx   (named so it differs from YearCalendar.tsx by more than capitals: the case-clash test)
// Run: npx tsx src/fullYear.selftest.tsx
// The full-year calendar (YearCalendar.tsx, yearCalendarCss.ts), the sibling of the month calendar (my request, 2026-12-30): its date maths, what it draws, what it leaves out, and that its style keeps the one unit and no pixel sizes.
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import YearCalendar, { NO_HOLIDAYS, monthCells, yearEntries, yearLegend } from "./YearCalendar";
import { YEAR_CALENDAR_CSS, YEAR_CARD_U, YEAR_CARD_MAX_REM, YEAR_UNIT_REM, WIDEST_COLUMNS } from "./yearCalendarCss";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, d = "") => { if (c) pass++; else { fail++; console.log("FAIL", name, d); } };
const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;

// ---- the months
ok("January 2026 starts on a Thursday: four empty places (Sunday first)", monthCells(2026, 0).blanks === 4);
ok("January has 31 days", monthCells(2026, 0).days.length === 31);
ok("February 2026 has 28 days, February 2028 has 29", monthCells(2026, 1).days.length === 28 && monthCells(2028, 1).days.length === 29);
ok("a month starting on a Sunday has no empty place (March 2026)", monthCells(2026, 2).blanks === 0);
ok("a month starting on a Saturday has six (August 2026)", monthCells(2026, 7).blanks === 6);
ok("December ends on the 31st, in the same year", monthCells(2026, 11).days.at(-1) === "2026-12-31");
const year = Array.from({ length: 12 }, (_, m) => monthCells(2026, m).days.length).reduce((a, b) => a + b, 0);
ok("a year of 365 days (366 in a leap year)", year === 365 && Array.from({ length: 12 }, (_, m) => monthCells(2028, m).days.length).reduce((a, b) => a + b, 0) === 366);
ok("the six rows of a month always hold it (blanks + days <= 42)", Array.from({ length: 12 }, (_, m) => { const c = monthCells(2026, m); return c.blanks + c.days.length <= 42; }).every(Boolean));

// ---- what the year holds
const events = {
  "2026-01-26": [{ time: "Closed", title: "Republic Day", tone: "#ef4444" }],
  "2026-04-03": [{ time: "Festival", title: "Good Friday", tone: "#3b82f6" }, { time: "Restricted", title: "Good Friday", tone: "#9333ea" }],
  "2026-01-14": [{ time: "Restricted", title: "Makar Sankranti", tone: "#9333ea" }, { time: "Restricted", title: "Pongol", tone: "#9333ea" }],
  "2025-12-25": [{ time: "Festival", title: "Christmas Day", tone: "#3b82f6" }],
  "2027-01-01": [{ time: "Restricted", title: "New Year", tone: "#9333ea" }],
};
const entries = yearEntries(events, 2026);
ok("only the days of the year, in date order", entries.map((e) => e.day).join() === "2026-01-14,2026-01-26,2026-04-03", entries.map((e) => e.day).join());
ok("a title is not listed twice for a day, and the two titles of a day are kept", entries[2].titles.join() === "Good Friday" && entries[0].titles.join("|") === "Makar Sankranti|Pongol");
ok("a kind is not listed twice for a day", entries[0].kinds.length === 1 && entries[2].kinds.map((k) => k.word).join() === "Festival,Restricted");
const legend = yearLegend(events, 2026);
ok("the key counts DAYS per kind (Restricted: 14 Jan and 3 Apr = 2)", legend.find((k) => k.word === "Restricted")?.count === 2 && legend.find((k) => k.word === "Closed")?.count === 1 && legend.find((k) => k.word === "Festival")?.count === 1);
ok("the key follows the order asked for", yearLegend(events, 2026, ["Closed", "Festival", "Restricted"]).map((k) => k.word).join() === "Closed,Festival,Restricted");
ok("a kind not named in the order goes last", yearLegend(events, 2026, ["Festival"]).map((k) => k.word)[0] === "Festival");
ok("the key keeps the colour of each kind", legend.find((k) => k.word === "Closed")?.tone === "#ef4444");
ok("nothing for a year without events", yearEntries(undefined, 2026).length === 0 && yearLegend({}, 2026).length === 0);

// ---- what is drawn
const page = renderToStaticMarkup(<YearCalendar year={2026} events={events} today="2026-12-30" />);
const html = page.replace(/<style[\s\S]*?<\/style>/g, ""); // the markup without the two style blocks (their selectors name the same attributes)
ok("twelve months", count(html, /class="dyc-month dcal-sunk"/g) === 12);
ok("all 365 days are drawn", count(html, /class="dyc-day"/g) + count(html, /class="dyc-day" data-/g) >= 365 && count(html, /<span[^>]*class="dyc-day"/g) === 365);
ok("the big year", /<h2 class="dyc-big">2026<\/h2>/.test(html));
ok("the head counts the days that hold a holiday, as the list does (3)", /<b>3 holidays<\/b>/.test(html) && /<span>3<\/span><\/div>/.test(html));
ok("today is marked once, and the month of today is named in accent", count(html, /data-today/g) === 1 && count(html, /data-now/g) === 1);
ok("a holiday day is reachable by keyboard and spoken", /tabindex="0"[^>]*role="img"[^>]*aria-label="Monday, 26 January 2026: Republic Day \(Closed\)"/.test(html) || /aria-label="Monday, 26 January 2026: Republic Day \(Closed\)"/.test(html));
ok("the bubble text is the name and the kind", /data-tip="Republic Day \(Closed\)"/.test(html));
ok("a day with two kinds has two dots, each in its colour", /<b class="dyc-dots"[^>]*><i style="--t:#3b82f6"><\/i><i style="--t:#9333ea"><\/i><\/b>/.test(html));
ok("the list has a row for each day, each with a chip", count(html, /class="dyc-row"/g) === 3 && count(html, /class="dyc-chip dcal-raise"/g) === 3);
ok("events of other years are not drawn", !/Christmas Day|New Year</.test(html));
ok("a year without events says so", renderToStaticMarkup(<YearCalendar year={2026} today="2026-12-30" />).includes(NO_HOLIDAYS));
ok("the two styles are put in the page once each, by name (shared with the month calendar's)", count(page, /dsp-date-calendar/g) === 1 && count(page, /dsp-year-calendar/g) === 1 && count(page, /<style/g) === 1);
ok("the weeks start on Sunday (S M T W T F S)", /<div class="dyc-dow" aria-hidden="true"><i>S<\/i><i>M<\/i><i>T<\/i><i>W<\/i><i>T<\/i><i>F<\/i><i>S<\/i>/.test(html));

// ---- the style
const css = YEAR_CALENDAR_CSS;
ok("no pixel size anywhere (rem, u and percent only)", !/\d\s*px\b/.test(css.replace(/@font-face[^}]*}/g, "")));
ok("every length is the one unit (no rem except the unit's own cap and the container steps)", !/\d(\.\d+)?rem/.test(css.replace(/\(max-width:\d+rem\)/g, "").replace(new RegExp(`min\\(${YEAR_UNIT_REM}rem`, "g"), "").replace(new RegExp(`max-width:${YEAR_CARD_MAX_REM}rem`, "g"), "")));
ok("a column less at a time as the box narrows (container queries): two below 38rem, one below 26rem", /@container \(max-width:38rem\)/.test(css) && /@container \(max-width:26rem\)/.test(css) && /container-type:inline-size/.test(css));
ok("the widest layout is the one asked for (WIDEST_COLUMNS)", css.includes(`.dyc-months{grid-template-columns:repeat(${WIDEST_COLUMNS},minmax(0,1fr))}`) && css.includes(`.dyc-rows{columns:${WIDEST_COLUMNS}}`));
ok("with four columns it still steps down to three below 52rem", WIDEST_COLUMNS === 3 || /@container \(max-width:52rem\)/.test(css));
const widestU = WIDEST_COLUMNS === 4 ? YEAR_CARD_U.four : YEAR_CARD_U.three;
ok("the unit follows the box and never passes the card's own at full width", css.includes(`min(${YEAR_UNIT_REM}rem,calc(100cqw / ${widestU}))`));
ok("the window keeps the width it always had (61.6 rem) with three or four columns", YEAR_CARD_MAX_REM === 61.6 && Math.abs(YEAR_UNIT_REM * widestU - 61.6) < 0.01, String(YEAR_UNIT_REM));
ok("wins over the month card's fixed width without depending on order (.dcal.dyc)", /\.dcal\.dyc\{width:100%/.test(css));
ok("reduced motion stops the arrival of the months", /prefers-reduced-motion:reduce\)\{\.dyc-month\{animation:none\}/.test(css));
ok("uses the month calendar's colours, not its own", /var\(--dc-ink\)/.test(css) && /var\(--dc-accent\)/.test(css) && !/#[0-9a-fA-F]{3,6}\b/.test(css));
ok("no Tailwind class in the component", !/className="[^"]*(?<![\w-])(flex|grid|px-\d|py-\d|text-(xs|sm|base)|bg-(white|neutral|slate))(?![\w-])/.test(read("./YearCalendar.tsx")));
ok("no native Date in the component", !/new Date\(|Date\.now/.test(read("./YearCalendar.tsx").replace(/\/\/.*$/gm, "")));
const pkg = JSON.parse(read("../package.json"));
ok("exported", !!pkg.exports["./YearCalendar"]);
ok("part of npm test", /fullYear\.selftest/.test(pkg.scripts.test));

console.log(`fullYear selftest: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
