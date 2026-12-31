"use client";
// src/DateCalendar.tsx
//
// THE ONE CALENDAR OF ALL THREE APPS, copied from the calendar in the video I was given (my request, 2026-12-28): a soft card with a Week | Month switch, the chosen day in big numbers, a strip of the week (or the whole month) with a raised pill on the chosen day,
// and a line for what is on that day. It is what opens when the calendar icon of any date box is pressed (DateField for the intranet and ESS, the date picker of IMS, through CalendarPopover.tsx).
// Look and motion: dateCalendarCss.ts (every size is a number of "u", 1 u = a pixel of the video, and --dc-u turns it into rem, so one variable sizes the card). Date maths: calendarDates.ts.
//
// How it behaves, as in the video: pressing a day slides the pill to it (the number under the pill turns accent-coloured only where the pill covers it), the big day and its names fade out and the new ones fade in, the line of the day swaps. Week | Month opens the strip into the whole month: the box grows, the other weeks fade in.
// What the video did not have and a date box needs: a day outside the earliest/latest day the box allows is faded and cannot be pressed; the two small round arrows beside the switch go to the previous/next week (or month); the round button at the top right (the sliders) goes to today and picks it;
// the arrow keys move between days (left/right a day, up/down a week, Page up/down a month, Home/End the ends of the week), Enter or Space picks. Today's number is bolder.
// The "+" (and the line of the day) are in the picture as they are in the video; the "+" tells the app through onAdd and otherwise stays pressed-off (disabled, dimmed); when an app passes neither events nor onAdd the whole lower part stays in the picture but dimmed and hidden from screen readers (my request, 2026-12-28); the line shows the first of the events the app passes in (none: "Nothing planned"); one dot per event under a day, at most three.
//
// Added 2026-12-29 for the People & Events block of the intranet (my request): an event may carry a `tone` (a colour: its dot under the day and the bar of the line use it, so closed, festival and restricted holidays keep their three colours); `onNavigate(day)` tells the app
// which month the card shows now (the app lists that month's events under the card and loads the year when it changes); `onYear(year)` puts ONE more round button on the card, small and raised like the arrows, a round button under the Today button, the same size, with a gap of 16 u between them (my request, 2026-12-29), and
// calls the app with the year shown: the intranet opens its full-year calendar with it. Without `onYear` the card is exactly as before.
//
// Props: value (yyyy-MM-dd or ""), onPick(day), min, max, events, onAdd(day), onNavigate(day), onYear(year), defaultView, today (for tests), label, className.

import * as React from "react";
import { CALENDAR_CSS, GEO } from "./dateCalendarCss";
import {
  DAY_LETTERS, MONTH_NAMES, addDays, addMonths, clampDay, dayName, dayOfMonth, inRange, isYmd, monthAndYear, monthRows, sundayOf, rowOfDay, sameMonth, spokenDay, todayYmd, type Ymd,
} from "./calendarDates";

export interface CalendarEvent { time: string; title: string; note?: string; /** a CSS colour for this event's dot and bar; none: the accent of the card */ tone?: string }
export type CalendarEvents = Record<string, CalendarEvent[]>;
export type CalendarView = "week" | "month";

export interface DateCalendarProps {
  value?: string;
  onPick: (day: Ymd) => void;
  min?: string;
  max?: string;
  events?: CalendarEvents;
  onAdd?: (day: Ymd) => void;
  /** Called with the day the card is on whenever the month it shows changes (and once at the start). */
  onNavigate?: (day: Ymd) => void;
  /** the chosen day (the white chip) goes along when the arrows, the month list or the year list move the calendar: the same day of the other month/week (the last day if that month is shorter). Only for a calendar that is browsed (People & Events); a date box leaves it off, because a chosen day closes its window. */
  followChip?: boolean;
  /** Gives the card a small round year button (full-year calendar); called with the year the card shows. */
  onYear?: (year: number) => void;
  defaultView?: CalendarView;
  /** Only for tests and pictures: the day that counts as today. */
  today?: Ymd;
  label?: string;
  className?: string;
}

/** The text of the line of the day when nothing is on. */
export const NOTHING_PLANNED = "Nothing planned";

/** Which view a key press goes to which day: left/right a day, up/down a week, Page up/down a month, Home/End the Sunday/Saturday of the week. Kept apart so the rule is tested. */
export function dayAfterKey(day: Ymd, key: string): Ymd | null {
  switch (key) {
    case "ArrowLeft": return addDays(day, -1);
    case "ArrowRight": return addDays(day, 1);
    case "ArrowUp": return addDays(day, -7);
    case "ArrowDown": return addDays(day, 7);
    case "PageUp": return addMonths(day, -1);
    case "PageDown": return addMonths(day, 1);
    case "Home": return sundayOf(day);
    case "End": return addDays(sundayOf(day), 6);
    default: return null;
  }
}

/** How far each day number is moved sideways (u) so that the INK of the number, not its text box, sits in the middle of its pill: measured on the drawn numbers 1 to 31 (the digit 1 has more room on its left). */
const INK_NUDGE = [0.62, 0.12, 0, 0.12, 0.12, -0.12, 0.25, -0.12, 0.12, 0.12, 0.62, 0.38, 0.12, 0.12, 0.12, 0, -0.38, -0.12, 0.25, -0.12, 0.37, -0.12, 0, -0.12, 0, -0.12, -0.62, -0.25, -0.25, 0.12, 0.62];
const nudge = (day: Ymd): React.CSSProperties => ({ transform: `translateX(calc(var(--dc-u) * ${INK_NUDGE[Number(day.slice(8, 10)) - 1] ?? 0}))` });

/** The pill's place: in the row's own box, the column's left edge plus what centres it, and the row's top plus the lift (u). */
export const pillOffset = (col: number, row: number): { x: number; y: number } => ({ x: col * GEO.cell + (GEO.cell - GEO.pill.width) / 2, y: row * GEO.trough.row + GEO.pill.lift });

/** The old content and the new one, both drawn, so the old can fade out while the new fades in (pure CSS animations that start when the new content is put: no timer, nothing to wait for). `prev` is null until the first change. */
function useLayers<T>(value: T, key: (v: T) => string): { prev: T | null; cur: T; changes: number } {
  const [state, setState] = React.useState<{ prev: T | null; cur: T; changes: number }>({ prev: null, cur: value, changes: 0 });
  if (key(value) !== key(state.cur)) setState({ prev: state.cur, cur: value, changes: state.changes + 1 });
  return state;
}

/** The three sliders of the round button at the top right, drawn as in the video: three lines of one length, a knob on each at a different place, the knob filled with the colour of the button so the line does not run through it. */
const Sliders = () => (
  <svg viewBox="0 0 12 11.4" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" aria-hidden="true">
    <path d="M.3 1.7H11.7M.3 5.7H11.7M.3 9.7H11.7" />
    <circle cx="7.25" cy="1.7" r="1.6" fill="var(--dc-raise-a)" /><circle cx="3.25" cy="5.7" r="1.6" fill="var(--dc-raise-a)" /><circle cx="9.5" cy="9.7" r="1.6" fill="var(--dc-raise-a)" />
  </svg>
);
const Chevron = ({ dir }: { dir: "left" | "right" }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={dir === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>
);
/** Twelve small squares, three by four: the twelve months of a year. */
const YearGrid = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {[0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={3 + c * 6.4} y={2.6 + r * 5.2} width="4.4" height="3.4" rx="1" />))}
  </svg>
);
const Plus = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
);

/** The years the list shows when the box has no limit: a person's date of birth and a date a few decades on. A limit of the box narrows it; the year of the box is always inside. */
const YEARS_FROM = 1900;
const YEARS_TO = 2100;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function DateCalendar({ value = "", onPick, min, max, events, onAdd, onNavigate, followChip = false, onYear, defaultView = "week", today, label = "Calendar", className }: DateCalendarProps) {
  const now = today && isYmd(today) ? today : todayYmd();
  const first = React.useMemo(() => clampDay(isYmd(value) ? value : now, min, max), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = React.useState<CalendarView>(defaultView);
  const [sel, setSel] = React.useState<Ymd>(first);
  const [cursor, setCursor] = React.useState<Ymd>(first);
  const [slow, setSlow] = React.useState(false);
  // what the strip under the big day shows: the days, the twelve months of a year, or a page of twelve years
  const [pane, setPane] = React.useState<"days" | "months" | "years">("days");
  const yearsBox = React.useRef<HTMLDivElement>(null);
  const settling = React.useRef(false); // true from the moment the years open until the person scrolls them: the year of the box stays in the second row while the strip grows
  const months = pane === "months";
  const years = pane === "years";
  const wantFocus = React.useRef(false);
  const wanted = React.useRef<number | null>(null); // the day of the month the person chose (see travel)
  const root = React.useRef<HTMLDivElement>(null);

  // a day the app sets from outside (the box was typed into while the calendar is open) is followed
  React.useEffect(() => { if (isYmd(value) && value !== sel) { wanted.current = null; setSel(value); setCursor(value); } }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = React.useMemo(() => monthRows(cursor), [cursor]);
  const here = rowOfDay(rows, cursor);
  const week = view === "week";
  const visibleRows = week ? 1 : rows.length;
  const selRow = rows.findIndex((r) => r.includes(sel));
  const selCol = selRow < 0 ? 0 : rows[selRow].indexOf(sel);
  const pill = pillOffset(selCol, Math.max(0, selRow));
  const pillHidden = selRow < 0 || (week && selRow !== here);

  const head = useLayers({ day: sel, month: cursor }, (v) => `${v.day}|${v.month.slice(0, 7)}`);
  const firstEventOf = (day: Ymd): CalendarEvent | undefined => events?.[day]?.[0];
  const headLayer = (v: { day: Ymd; month: Ymd }, kind: "leave" | "enter" | "still", n: number) => (
    <div className="dcal-layer" key={`${n}${kind}`} {...(kind === "leave" ? { "data-leave": "", "aria-hidden": true } : kind === "enter" ? { "data-enter": "" } : {})}>
      <div className="dcal-big">{dayOfMonth(v.day)}</div>
      <div className="dcal-meta"><b>{dayName(v.day)}</b>{kind === "leave" ? <span className="dcal-label">{monthAndYear(v.month)}</span> : (
        // the month and the year are two buttons: the month opens the twelve months, the year opens the years (my request, 2026-12-28)
        <span className="dcal-label">
          <button type="button" className="dcal-lm" onClick={openMonths} aria-expanded={months} aria-label={`${MONTH_NAMES[Number(v.month.slice(5, 7)) - 1]}, choose a month`}>{MONTH_NAMES[Number(v.month.slice(5, 7)) - 1]}</button>
          <button type="button" className="dcal-ly" onClick={openYears} aria-expanded={years} aria-label={`${v.month.slice(0, 4)}, choose a year`}>{v.month.slice(0, 4)}</button>
        </span>
      )}</div>
    </div>
  );
  const eventLayer = (v: { day: Ymd; month: Ymd }, kind: "leave" | "enter" | "still", n: number) => {
    const ev = firstEventOf(v.day);
    return (
      <div className="dcal-layer dcal-event-in" key={`${n}${kind}`} {...(kind === "leave" ? { "data-leave": "", "aria-hidden": true } : kind === "enter" ? { "data-enter": "" } : {})}>
        {ev ? (
          <>
            <i className="dcal-event-bar" {...(ev.tone ? { style: { background: ev.tone } } : {})} />
            <span className="dcal-event-time">{ev.time}</span>
            <span className="dcal-event-title">{ev.title}</span>
            {ev.note && <span className="dcal-event-note">{ev.note}</span>}
          </>
        ) : <span className="dcal-event-none">{NOTHING_PLANNED}</span>}
      </div>
    );
  };

  const pick = (day: Ymd) => {
    if (!inRange(day, min, max)) return;
    wanted.current = null;
    setSlow(false);
    setSel(day);
    setCursor(day);
    onPick(day);
  };
  const go = (day: Ymd) => { setSlow(false); setCursor(clampDay(day, min, max)); };
  // the arrows and the month/year lists: the chip goes along when the app asked for it (followChip), otherwise only the view moves
  // the day of the month the person chose is remembered: 30 Dec, then February (28), then back in January it is 30 again (my request, 2026-12-30). A week step, a picked day or a day typed into the box starts a new memory.
  const travel = (day: Ymd, byMonth: boolean) => {
    if (!followChip) { go(day); return; }
    const want = byMonth ? (wanted.current ?? Number(sel.slice(8, 10))) : 0;
    const last = Number(addDays(addMonths(`${day.slice(0, 8)}01`, 1), -1).slice(8, 10));
    pick(clampDay(want ? `${day.slice(0, 8)}${String(Math.min(want, last)).padStart(2, "0")}` : day, min, max));
    if (want) wanted.current = want;
  };
  const step = (dir: -1 | 1) => years ? scrollYears(dir) : (() => { const from = followChip ? sel : cursor; travel(months ? addMonths(from, dir * 12) : week ? addDays(from, dir * 7) : addMonths(from, dir), months || !week); })();
  // pressing and holding an arrow keeps stepping (a date of birth is decades away); a key press (click without a pointer) steps once
  const stepNow = React.useRef(step);
  stepNow.current = step;
  const holding = React.useRef<{ t?: ReturnType<typeof setTimeout>; i?: ReturnType<typeof setInterval> }>({});
  const stopHold = () => { clearTimeout(holding.current.t); clearInterval(holding.current.i); };
  const startHold = (dir: -1 | 1) => { stopHold(); stepNow.current(dir); holding.current.t = setTimeout(() => { holding.current.i = setInterval(() => stepNow.current(dir), 110); }, 450); };
  React.useEffect(() => stopHold, []);
  const holdProps = (dir: -1 | 1) => ({
    onPointerDown: (e: React.PointerEvent) => { if (e.button === 0) startHold(dir); },
    onPointerUp: stopHold, onPointerLeave: stopHold, onPointerCancel: stopHold,
    onClick: (e: React.MouseEvent) => { if (e.detail === 0) step(dir); },
  });
  const openMonths = () => { setSlow(true); setView("month"); setPane((p) => (p === "months" ? "days" : "months")); };
  const openYears = () => { setSlow(true); setView("month"); settling.current = true; setPane((p) => (p === "years" ? "days" : "years")); };
  // a year chosen goes on to the months of that year (year, then month, then day)
  const chooseYear = (y: number) => { const from = followChip ? sel : cursor; travel(addMonths(from, (y - Number(from.slice(0, 4))) * 12), true); setPane("months"); };
  const cursorYear = Number(cursor.slice(0, 4));
  // the app is told which month is shown (a new month only, not every day of it)
  const onNavigateNow = React.useRef(onNavigate);
  onNavigateNow.current = onNavigate;
  const shownMonth = cursor.slice(0, 7);
  React.useEffect(() => { onNavigateNow.current?.(cursor); }, [shownMonth]); // eslint-disable-line react-hooks/exhaustive-deps
  const firstYear = Math.min(isYmd(min) ? Number(min.slice(0, 4)) : YEARS_FROM, cursorYear);
  const lastYear = Math.max(isYmd(max) ? Number(max.slice(0, 4)) : YEARS_TO, cursorYear);
  const yearList = React.useMemo(() => Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i), [firstYear, lastYear]);
  const rowPx = () => { const kids = yearsBox.current?.children; return kids && kids.length > 3 ? (kids[3] as HTMLElement).offsetTop - (kids[0] as HTMLElement).offsetTop : 0; };
  // the arrows move the list four rows (twelve years) up or down
  const scrollYears = (dir: -1 | 1) => { const box = yearsBox.current; if (!box) return; settling.current = false; box.scrollBy({ top: dir * 4 * (rowPx() || 1), behavior: reducedMotion() ? "auto" : "smooth" }); };
  // when the list opens, the year of the box is put in the second row, so the years before it and after it are both in sight
  const alignYears = () => { const box = yearsBox.current; const px = rowPx(); if (!box || !px) return; box.scrollTop = Math.max(0, Math.floor((cursorYear - firstYear) / 3) - 1) * px; };
  React.useEffect(() => {
    const box = yearsBox.current;
    if (!years || !box) return;
    alignYears();
    // the strip is still growing for a moment (week into month): each growth puts the list back in place, until the person touches it
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { if (settling.current) alignYears(); });
    watch?.observe(box);
    const stop = setTimeout(() => { settling.current = false; }, 1200);
    return () => { watch?.disconnect(); clearTimeout(stop); };
  }, [years]); // eslint-disable-line react-hooks/exhaustive-deps
  const chooseMonth = (m: number) => { const from = followChip ? sel : cursor; travel(addMonths(from, m - (Number(from.slice(5, 7)) - 1)), true); setPane("days"); };
  const monthAllowed = (m: number) => { const probe = addMonths(cursor, m - (Number(cursor.slice(5, 7)) - 1)); const first = `${probe.slice(0, 8)}01`; const last = addDays(addMonths(first, 1), -1); return inRange(first, min, max) || inRange(last, min, max) || (isYmd(min) && first < min && last > (max ?? "9999-12-31")); };
  const goToday = () => { const d = clampDay(now, min, max); if (inRange(now, min, max)) pick(d); else go(d); };

  React.useEffect(() => {
    if (!wantFocus.current) return;
    wantFocus.current = false;
    root.current?.querySelector<HTMLButtonElement>(`.dcal-rows button[data-day="${cursor}"]`)?.focus();
  }, [cursor]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && pane !== "days") { e.stopPropagation(); setPane("days"); return; }
    if (!(e.target as HTMLElement).closest(".dcal-rows")) return;
    const next = dayAfterKey(cursor, e.key);
    if (!next) return;
    e.preventDefault();
    wantFocus.current = true;
    go(next);
  };

  const dotsOf = (day: Ymd) => Math.min(3, events?.[day]?.length ?? 0);
  const renderRow = (days: Ymd[], r: number, ink: boolean) => (
    <div className="dcal-row" key={days[0]} {...(!ink && r === here ? { "data-here": "" } : {})}>
      {days.map((day) => {
        const out = !sameMonth(day, cursor);
        const common = { className: "dcal-day", ...(out ? { "data-out": "" } : {}), ...(day === now ? { "data-today": "" } : {}) } as const;
        const n = dotsOf(day);
        const dots = n > 0 && <b className="dcal-dots" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} {...(events?.[day]?.[i]?.tone ? { style: { background: events[day][i].tone } } : {})} />)}</b>;
        if (ink) return <div key={day} {...common} aria-hidden="true"><span style={nudge(day)}>{dayOfMonth(day)}</span>{dots}</div>;
        return (
          <button type="button" key={day} {...common} data-day={day} tabIndex={day === cursor ? 0 : -1} disabled={!inRange(day, min, max)} onClick={() => pick(day)} aria-label={spokenDay(day) + (n ? `, ${events?.[day]?.length} ${events?.[day]?.length === 1 ? "event" : "events"}` : "")} aria-pressed={day === sel}>
            <span style={nudge(day)}>{dayOfMonth(day)}</span>
            {dots}
          </button>
        );
      })}
    </div>
  );

  const rowsTransform = `translateY(calc(var(--dc-u) * ${week ? -here * GEO.trough.row : 0}))`;
  const pillTransform = `translate(calc(var(--dc-u) * ${pill.x}), calc(var(--dc-u) * ${pill.y}))`;
  const inkTransform = `translate(calc(var(--dc-u) * ${-pill.x}), calc(var(--dc-u) * ${-pill.y}))`;

  return (
    <div ref={root} className={className ? `dcal ${className}` : "dcal"} data-view={view} {...(onYear ? { "data-year": "" } : {})} {...(slow ? { "data-slow": "" } : {})} {...(pane !== "days" ? { "data-pane": pane } : {})} role="group" aria-label={label} onKeyDown={onKeyDown}>
      <style href="dsp-date-calendar" precedence="default">{CALENDAR_CSS}</style>
      <div className="dcal-card">
        <div className="dcal-top">
          <div className="dcal-seg dcal-sunk" role="group" aria-label="View">
            <i className="dcal-seg-pill dcal-raise" aria-hidden="true" />
            <button type="button" onClick={() => { setSlow(true); setPane("days"); setView("week"); }} aria-pressed={week}>Week</button>
            <button type="button" onClick={() => { setSlow(true); setPane("days"); setView("month"); }} aria-pressed={!week}>Month</button>
          </div>
          <div className="dcal-tools">
            <button type="button" className="dcal-round dcal-step dcal-raise" {...holdProps(-1)} aria-label={years ? "Previous years" : months ? "Previous year" : week ? "Previous week" : "Previous month"}><Chevron dir="left" /></button>
            <button type="button" className="dcal-round dcal-step dcal-raise" {...holdProps(1)} aria-label={years ? "Next years" : months ? "Next year" : week ? "Next week" : "Next month"}><Chevron dir="right" /></button>
            <button type="button" className="dcal-round dcal-tool dcal-raise" onClick={goToday} disabled={false} aria-label="Today"><Sliders /></button>
          </div>
        </div>

        <div className="dcal-head" aria-live="polite">
          {head.prev && headLayer(head.prev, "leave", head.changes - 1)}
          {headLayer(head.cur, head.changes ? "enter" : "still", head.changes)}
          {onYear && <button type="button" className="dcal-round dcal-tool dcal-raise dcal-yearbtn" onClick={() => onYear(cursorYear)} aria-label={`Calendar of the whole year ${cursorYear}`} title={`Whole year ${cursorYear}`}><YearGrid /></button>}
        </div>

        <div className="dcal-trough dcal-sunk">
          <div className="dcal-dow" aria-hidden="true">{DAY_LETTERS.map((l, i) => <i key={i}>{l}</i>)}</div>
          <div className="dcal-clip" style={{ height: `calc(var(--dc-u) * ${visibleRows * GEO.trough.row})` }}>
            <div className="dcal-rows" style={{ transform: rowsTransform }}>
              {rows.map((days, r) => renderRow(days, r, false))}
            </div>
          </div>
          <div className="dcal-months" aria-hidden={!months} role="group" aria-label={`Months of ${cursor.slice(0, 4)}`}>
            {MONTH_NAMES.map((name, m) => (
              <button type="button" key={name} className="dcal-month" tabIndex={months ? 0 : -1} disabled={!months || !monthAllowed(m)} aria-pressed={Number(cursor.slice(5, 7)) - 1 === m} onClick={() => chooseMonth(m)}>{name.slice(0, 3)}</button>
            ))}
          </div>
          <div ref={yearsBox} className="dcal-years" aria-hidden={!years} role="group" aria-label="Years" onWheel={() => { settling.current = false; }} onTouchStart={() => { settling.current = false; }} onPointerDown={() => { settling.current = false; }}>
            {yearList.map((y) => (
              <button type="button" key={y} className="dcal-year" tabIndex={years ? (y === cursorYear ? 0 : -1) : -1} disabled={!years} aria-pressed={cursorYear === y} onClick={() => chooseYear(y)}>{y}</button>
            ))}
          </div>
          <div className="dcal-pilltrack" style={{ transform: rowsTransform }}>
            <div className="dcal-pill" data-none={pillHidden ? "" : undefined} style={{ transform: pillTransform }} aria-hidden="true">
              <i className="dcal-pill-face dcal-raise" key={`f${head.changes}`} {...(head.changes ? { "data-run": "" } : {})} />
              <div className="dcal-pill-clip" key={`c${head.changes}`} {...(head.changes ? { "data-run": "" } : {})}>
                <div className="dcal-pill-ink" style={{ width: `calc(var(--dc-u) * ${GEO.trough.width})`, transform: inkTransform }}>
                  {rows.map((days, r) => renderRow(days, r, true))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="dcal-foot" {...(!onAdd && !events ? { "data-idle": "", "aria-hidden": true } : {})}>
          <div className="dcal-event dcal-sunk">
            {head.prev && eventLayer(head.prev, "leave", head.changes - 1)}
            {eventLayer(head.cur, head.changes ? "enter" : "still", head.changes)}
          </div>
          <button type="button" className="dcal-add dcal-raise" onClick={() => onAdd?.(sel)} aria-label="Add" {...(onAdd ? {} : { disabled: true, tabIndex: -1, "data-off": "" })}><Plus /></button>
        </div>
      </div>
    </div>
  );
}

