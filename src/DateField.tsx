"use client";
// src/DateField.tsx
//
// A DATE FIELD WHOSE CALENDAR BUTTON OPENS AND CLOSES THE CALENDAR, the same in every app (the intranet, ESS; IMS's own pickers behave the same way): the browser's own little calendar icon only opens the calendar (a second click on it opens it again instead of closing it),
// so this hides that icon and draws a button that toggles.
// The typing part is still the browser's date input (day, month, year; the keyboard works; min and max are respected). The button opens the calendar with showPicker() and closes it by taking the focus away from the input, which makes the browser drop its calendar.
// The button counts the calendar as open from the moment it opens it until the input loses focus (a click anywhere else) or a date is chosen. On a mouse press the button does not take the focus, otherwise the input would lose focus the instant the button is pressed and the second press would open again.
//
// NOTHING HERE DEPENDS ON THE APP: no Tailwind class (the app may use Tailwind 3, 4 or none), no icon library (the icon is drawn here), only React. The few rules it needs are one <style> block that React puts in the page once (rem sizes, so it follows the page's own scale).
// The look of the field itself is the app's own: `className` goes on the input. The button's colour is the text colour of the place, a little faded. `compact` is for small fields (a narrower button and icon).
// Any other input attribute (disabled, required, readOnly, aria-invalid, style, data-...) goes to the input.
// Props: id, value (yyyy-MM-dd), onChange(value), min, max, label (for the screen reader, default "Calendar"), className, compact.
// Used by: ESS medical-bill ClaimStudio.tsx; the intranet's date tool and admin panels. Import: import DateField from "dsp-shared/DateField";

import * as React from "react";

/** What the button does when it is pressed: it closes a calendar that is open and opens one that is closed. Kept apart so the rule is tested without a browser. */
export const calendarAction = (open: boolean): "close" | "open" => (open ? "close" : "open");

/** The widths of the button, in rem: the field keeps this much room on its right so the date never runs under the button. */
export const DATE_FIELD_BUTTON_REM = { normal: 3, compact: 2 } as const;

const CSS = `
.dsp-date-field{position:relative}
.dsp-date-field>input::-webkit-calendar-picker-indicator{display:none}
.dsp-date-field>input{padding-inline-end:${DATE_FIELD_BUTTON_REM.normal}rem!important}
.dsp-date-field-compact>input{padding-inline-end:${DATE_FIELD_BUTTON_REM.compact}rem!important}
.dsp-date-field>button{position:absolute;inset-block:0;inset-inline-end:0;width:${DATE_FIELD_BUTTON_REM.normal}rem;display:grid;place-items:center;margin:0;padding:0;border:0;background:none;color:inherit;opacity:.6;cursor:pointer;transition:opacity .15s}
.dsp-date-field-compact>button{width:${DATE_FIELD_BUTTON_REM.compact}rem}
.dsp-date-field>button:hover:not(:disabled){opacity:1}
.dsp-date-field>button:disabled{opacity:.3;cursor:not-allowed}
.dsp-date-field>button>svg{width:1.25rem;height:1.25rem}
.dsp-date-field-compact>button>svg{width:1rem;height:1rem}
`;

export interface DateFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "min" | "max"> {
  id: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  label?: string;
  compact?: boolean;
}

/** The calendar drawing (the "calendar with days" of the Lucide set, drawn here so the package needs no icon library). */
const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 2v4M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" />
    <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" />
  </svg>
);

export default function DateField({ id, value, onChange, min, max, label = "Calendar", className, compact = false, onBlur, disabled, readOnly, ...rest }: DateFieldProps) {
  const input = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const inert = Boolean(disabled || readOnly);

  const toggle = () => {
    const el = input.current;
    if (!el || inert) return;
    if (calendarAction(open) === "close") { el.blur(); setOpen(false); return; }
    el.focus();
    try { el.showPicker(); setOpen(true); } catch { /* a browser without showPicker: nothing to open, the date is still typed in the field */ }
  };

  return (
    <div className={compact ? "dsp-date-field dsp-date-field-compact" : "dsp-date-field"}>
      <style href="dsp-date-field" precedence="default">{CSS}</style>
      <input
        {...rest}
        ref={input} id={id} type="date" min={min} max={max} value={value} disabled={disabled} readOnly={readOnly} className={className}
        onChange={(e) => { onChange(e.target.value); setOpen(false); }}
        onBlur={(e) => { setOpen(false); onBlur?.(e); }}
      />
      <button type="button" onClick={toggle} onMouseDown={(e) => e.preventDefault()} disabled={inert} aria-label={label} aria-expanded={open} aria-controls={id}>
        <CalendarIcon />
      </button>
    </div>
  );
}
