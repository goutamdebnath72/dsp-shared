"use client";
// src/YearCalendar.tsx
//
// THE FULL-YEAR CALENDAR, the sibling of the month calendar DateCalendar (my request, 2026-12-30: next to the new month calendar the old full-year one looked ordinary and dull, so it is made again in the same design language).
// One soft card: the year in big light numbers, what the year holds (how many days, and a key of the colours), the twelve months each pressed into the card with the week letters in small mono type, today on a raised chip, a dot of the right colour under every holiday and its name in a bubble on hover or focus,
// and the list of the holidays below, each date on a raised chip. Hovering a holiday in the grid lights its row in the list and the other way round.
// It takes the same events as the month calendar does (CalendarEvents: { "2026-01-26": [{ time: "Closed", title: "Republic Day", tone: "#ef4444" }] }): `time` is the kind of the day (the word in the key and the list), `tone` its colour. Events of another year are ignored. The weeks start on Sunday, as in the month calendar.
// The look: yearCalendarCss.ts on top of dateCalendarCss.ts (same colours, same "u" unit, light and dark). No Tailwind class and no import line in the app: the CSS comes with the component. A window around it (scrim, cross, Escape) is the app's own: the intranet's is YearCalendarWindow.tsx.
// Props: year, events, order (the order of the kinds in the key), today (for tests and pictures), label, className.

import * as React from "react";
import { CALENDAR_CSS } from "./dateCalendarCss";
import { YEAR_CALENDAR_CSS, YEAR_CARD_MAX_REM } from "./yearCalendarCss";

/** How wide the card gets at most, in rem (a window around it takes this width, so its close cross stands at the card's corner). */
export { YEAR_CARD_MAX_REM };
import { DAY_LETTERS, MONTH_NAMES, addDays, dayOfMonth, makeYmd, spokenDay, todayYmd, weekdayIndex, type Ymd } from "./calendarDates";
import type { CalendarEvents } from "./DateCalendar";

export interface YearCalendarProps {
  year: number;
  events?: CalendarEvents;
  /** Only for tests and pictures: the day that counts as today. */
  /** The order of the kinds in the key (their words, e.g. ["Closed", "Festival", "Restricted"]); a kind not named goes last, in the order of its first day. */
  order?: string[];
  today?: Ymd;
  label?: string;
  className?: string;
}

/** The text of the list when the year holds nothing. */
export const NO_HOLIDAYS = "No holidays listed for this year.";

/** The cells of one month (0 = January): how many empty places before the 1st (the week starts on Sunday) and the days. */
export function monthCells(year: number, month: number): { blanks: number; days: Ymd[] } {
  const first = makeYmd(year, month + 1, 1);
  const length = dayOfMonth(addDays(makeYmd(year, month + 2, 1), -1));
  return { blanks: weekdayIndex(first), days: Array.from({ length }, (_, i) => addDays(first, i)) };
}

export interface YearEntry { day: Ymd; titles: string[]; kinds: Array<{ word: string; tone?: string }> }
/** The days of the year that hold something, in date order, one entry a day: the titles of that day (no title twice) and its kinds (no kind twice). */
export function yearEntries(events: CalendarEvents | undefined, year: number): YearEntry[] {
  const out: YearEntry[] = [];
  for (const day of Object.keys(events ?? {}).filter((d) => d.startsWith(`${year}-`)).sort()) {
    const entry: YearEntry = { day, titles: [], kinds: [] };
    for (const e of events![day] ?? []) {
      if (e.title && !entry.titles.includes(e.title)) entry.titles.push(e.title);
      if (e.time && !entry.kinds.some((k) => k.word === e.time)) entry.kinds.push({ word: e.time, tone: e.tone });
    }
    if (entry.titles.length || entry.kinds.length) out.push(entry);
  }
  return out;
}

/** The key of the colours: each kind that occurs in the year with the number of DAYS that have it (a day with two kinds counts once for each), in the order asked for (`order`), the others after them in the order of their first day. */
export function yearLegend(events: CalendarEvents | undefined, year: number, order: string[] = []): Array<{ word: string; tone?: string; count: number }> {
  const out: Array<{ word: string; tone?: string; count: number }> = [];
  for (const day of Object.keys(events ?? {}).filter((d) => d.startsWith(`${year}-`)).sort()) {
    const seen = new Set<string>();
    for (const e of events![day] ?? []) {
      if (!e.time || seen.has(e.time)) continue;
      seen.add(e.time);
      const hit = out.find((k) => k.word === e.time);
      if (hit) hit.count++; else out.push({ word: e.time, tone: e.tone, count: 1 });
    }
  }
  const rank = (w: string) => { const i = order.indexOf(w); return i < 0 ? order.length : i; };
  return out.map((k, i) => ({ k, i })).sort((a, b) => rank(a.k.word) - rank(b.k.word) || a.i - b.i).map((x) => x.k);
}

const toneStyle = (tone?: string): React.CSSProperties | undefined => (tone ? ({ ["--t" as string]: tone } as React.CSSProperties) : undefined);

type Hot = Ymd | null;

const Month = React.memo(function Month({ year, month, byDay, today, hot, setHot }: { year: number; month: number; byDay: Map<Ymd, YearEntry>; today: Ymd; hot: Hot; setHot: (d: Hot) => void }) {
  const { blanks, days } = monthCells(year, month);
  const name = MONTH_NAMES[month];
  return (
    <section className="dyc-month dcal-sunk" style={{ ["--i" as string]: month } as React.CSSProperties} aria-label={`${name} ${year}`}>
      <h3 className="dyc-mname" {...(today.slice(0, 7) === `${year}-${String(month + 1).padStart(2, "0")}` ? { "data-now": "" } : {})}>{name}</h3>
      <div className="dyc-dow" aria-hidden="true">{DAY_LETTERS.map((l, i) => <i key={i}>{l}</i>)}</div>
      <div className="dyc-grid">
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} aria-hidden="true" />)}
        {days.map((day) => {
          const entry = byDay.get(day);
          const flags: Record<string, string> = {};
          if (day === today) flags["data-today"] = "";
          if (entry) {
            flags["data-h"] = "";
            flags["data-tip"] = entry.titles.map((t, i) => (entry.kinds[i] ? `${t} (${entry.kinds[i].word})` : t)).join("  ·  ") || entry.kinds.map((k) => k.word).join(", ");
          }
          if (hot === day) flags["data-hot"] = "";
          return (
            <span
              key={day}
              className="dyc-day"
              {...flags}
              {...(entry ? { tabIndex: 0, role: "img", "aria-label": `${spokenDay(day)}: ${entry.titles.join(" / ")}${entry.kinds.length ? ` (${entry.kinds.map((k) => k.word).join(", ")})` : ""}`, onMouseEnter: () => setHot(day), onMouseLeave: () => setHot(null), onFocus: () => setHot(day), onBlur: () => setHot(null) } : {})}
            >
              {dayOfMonth(day)}
              {entry && <b className="dyc-dots" aria-hidden="true" style={{ fontWeight: "inherit" }}>{entry.kinds.slice(0, 3).map((k) => <i key={k.word} style={toneStyle(k.tone)} />)}</b>}
            </span>
          );
        })}
      </div>
    </section>
  );
});

export default function YearCalendar({ year, events, order, today, label, className }: YearCalendarProps) {
  const now = today ?? todayYmd();
  const [hot, setHot] = React.useState<Hot>(null);
  const entries = React.useMemo(() => yearEntries(events, year), [events, year]);
  const legend = React.useMemo(() => yearLegend(events, year, order), [events, year, order]);
  const byDay = React.useMemo(() => new Map(entries.map((e) => [e.day, e])), [entries]);
  const total = entries.length; // days that hold a holiday, the same number the list below ends with
  return (
    <div className="dyc-wrap">
      <div className={className ? `dcal dyc ${className}` : "dcal dyc"} role="group" aria-label={label ?? `Calendar of ${year}`}>
        <style href="dsp-date-calendar" precedence="default">{CALENDAR_CSS}</style>
        <style href="dsp-year-calendar" precedence="default">{YEAR_CALENDAR_CSS}</style>
        <div className="dcal-card">
          <div className="dyc-head">
            <h2 className="dyc-big">{year}</h2>
            <div className="dyc-side">
              <b>{total === 1 ? "1 holiday" : `${total} holidays`}</b>
              {legend.length > 0 && (
                <ul className="dyc-legend" aria-label="Kinds of holiday">
                  {legend.map((k) => <li key={k.word} style={toneStyle(k.tone)}><i aria-hidden="true" />{k.word}<em>{k.count}</em></li>)}
                </ul>
              )}
            </div>
          </div>

          <div className="dyc-months">
            {Array.from({ length: 12 }, (_, m) => (
              <Month key={m} year={year} month={m} byDay={byDay} today={now} hot={hot && hot.startsWith(`${year}-${String(m + 1).padStart(2, "0")}`) ? hot : null} setHot={setHot} />
            ))}
          </div>

          <div className="dyc-listbox dcal-sunk">
            <div className="dyc-listhead"><span>{year} holiday list</span><span>{entries.length}</span></div>
            {entries.length > 0 ? (
              <ol className="dyc-rows">
                {entries.map((e) => (
                  <li key={e.day} className="dyc-row" {...(hot === e.day ? { "data-hot": "" } : {})} onMouseEnter={() => setHot(e.day)} onMouseLeave={() => setHot(null)}>
                    <span className="dyc-chip dcal-raise" aria-hidden="true"><b>{dayOfMonth(e.day)}</b><span>{MONTH_NAMES[Number(e.day.slice(5, 7)) - 1].slice(0, 3)}</span></span>
                    <span className="dyc-text">
                      <span className="dyc-title">{e.titles.join(" / ")}</span>
                      <span className="dyc-kinds">{e.kinds.map((k) => <span key={k.word} className="dyc-kind" style={toneStyle(k.tone)}><i aria-hidden="true" />{k.word}</span>)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="dyc-none">{NO_HOLIDAYS}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
