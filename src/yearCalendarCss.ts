// src/yearCalendarCss.ts
//
// THE LOOK OF THE SHARED FULL-YEAR CALENDAR (YearCalendar.tsx), made to sit beside the month calendar (DateCalendar, dateCalendarCss.ts) and look like its sibling (my request, 2026-12-30: the full-year calendar looked ordinary and dull next to the new month calendar).
// The same soft card, the same raised and pressed-in parts, the same colour variables (so the dark look follows [data-theme='dark'] by itself), the same "u" unit: every length is calc(var(--dc-u) * N), nothing is a pixel number, nothing is Tailwind (the intranet is Tailwind 3, ESS and IMS Tailwind 4).
// The card has four columns of months on a wide window and loses a column at a time on a narrower one (container queries on the box the card stands in, not on the screen), the unit following the box, so it is never cut off and never tiny.
// Written after CALENDAR_CSS in the page; the selectors are `.dcal.dyc …` (more specific) so the order of the two <style> blocks does not matter.

import { u } from "./dateCalendarCss";

/** How many months stand in a row on a wide window: 3 (four rows of three months) or 4 (three rows of four). Tried with 3 on 2026-12-30 and set back to 4 the same day (the owner chose four); set 3 to try it again. Narrower windows lose a column at a time either way. */
export const WIDEST_COLUMNS = 4 as 3 | 4;

/** The design widths of the card in u for 4, 3, 2 and 1 columns of months (a month tile is 272.5 u wide in all of them). */
export const YEAR_CARD_U = { four: 1240, three: 940, two: 640, one: 345 } as const;
const WIDEST_U = WIDEST_COLUMNS === 4 ? YEAR_CARD_U.four : YEAR_CARD_U.three;
/** The widest the card gets, in rem: the width the window had before the redesign (61.6 rem), whatever the number of columns, so three months in a row mean bigger months, not a narrower window (my request, 2026-12-30). */
export const YEAR_CARD_MAX_REM = 61.6;
/** Rem per u at that width: the unit of the card on a wide window (a little more than the month calendar's when there are three columns, the months being bigger). */
export const YEAR_UNIT_REM = Math.round((YEAR_CARD_MAX_REM / WIDEST_U) * 100000) / 100000;

const unit = (w: number) => `min(${YEAR_UNIT_REM}rem,calc(100cqw / ${w}))`;

export const YEAR_CALENDAR_CSS = `
.dyc-wrap{container-type:inline-size;width:100%;max-width:${YEAR_CARD_MAX_REM}rem;margin-inline:auto}
.dcal.dyc{width:100%;--dc-unit:${unit(WIDEST_U)}}
${WIDEST_COLUMNS === 4 ? `.dcal.dyc .dyc-months{grid-template-columns:repeat(4,minmax(0,1fr))}.dcal.dyc .dyc-rows{columns:4}
@container (max-width:52rem){.dcal.dyc{--dc-unit:${unit(YEAR_CARD_U.three)}}.dcal.dyc .dyc-months{grid-template-columns:repeat(3,minmax(0,1fr))}.dcal.dyc .dyc-rows{columns:3}}` : `.dcal.dyc .dyc-months{grid-template-columns:repeat(3,minmax(0,1fr))}.dcal.dyc .dyc-rows{columns:3}`}
@container (max-width:38rem){.dcal.dyc{--dc-unit:${unit(YEAR_CARD_U.two)}}.dcal.dyc .dyc-months{grid-template-columns:repeat(2,minmax(0,1fr))}.dcal.dyc .dyc-rows{columns:2}}
@container (max-width:26rem){.dcal.dyc{--dc-unit:${unit(YEAR_CARD_U.one)}}.dcal.dyc .dyc-months{grid-template-columns:minmax(0,1fr)}.dcal.dyc .dyc-rows{columns:1}}

/* the head: the year in big light numbers (like the big day of the month calendar), and what the year holds */
.dyc-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:${u(6)} ${u(24)};margin-bottom:${u(24)}}
.dyc-big{margin:0 0 0 ${u(-4)};font-size:${u(118.5)};font-weight:300;line-height:1;letter-spacing:${u(-3)};color:var(--dc-big);font-variant-numeric:lining-nums}
.dyc-side{padding-bottom:${u(12)};text-align:right}
.dyc-side b{display:block;font-size:${u(20.7)};font-weight:520;line-height:1.2;color:var(--dc-ink)}
.dyc-legend{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:${u(6)} ${u(18)};margin:${u(9)} 0 0;padding:0;list-style:none;font-size:${u(15)};font-weight:430;color:var(--dc-soft)}
.dyc-legend li{display:flex;align-items:center;gap:${u(7)}}
.dyc-legend i,.dyc-kind i{display:block;flex:none;width:${u(8)};height:${u(8)};border-radius:50%;background:var(--t,var(--dc-accent))}
.dyc-legend em{font-style:normal;font-family:"DSP Geist Mono",var(--font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:${u(13)};color:var(--dc-faint)}

/* the twelve months, each pressed into the card like the week strip of the month calendar */
.dyc-months{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:${u(26)}}
.dyc-month{border-radius:${u(34)};padding:${u(16)} ${u(16)} ${u(14)};animation:dyc-in .5s cubic-bezier(.2,.7,.2,1) calc(var(--i) * 45ms) backwards}
@keyframes dyc-in{from{opacity:0;transform:translateY(${u(10)})}}
.dyc-mname{margin:0;padding:${u(2)} ${u(4)} ${u(8)};font-size:${u(17.5)};font-weight:580;line-height:1.2;color:var(--dc-ink)}
.dyc-mname[data-now]{color:var(--dc-accent)}
.dyc-dow{display:grid;grid-template-columns:repeat(7,1fr);height:${u(22)};font-family:"DSP Geist Mono",var(--font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:${u(10.5)};font-weight:500;letter-spacing:${u(.5)};text-align:center;line-height:${u(22)};color:var(--dc-off)}
.dyc-dow i{font-style:normal}
.dyc-dow i:nth-child(7n+1),.dyc-dow i:nth-child(7n){color:var(--dc-accent);opacity:.75}
.dyc-grid{display:grid;grid-template-columns:repeat(7,1fr);grid-template-rows:repeat(6,${u(31)})}

/* a day: the number, a dot of the colour of each holiday under it, today on a raised chip, and the name of the holiday in a bubble when it is hovered or reached by the keyboard */
.dyc-day{position:relative;z-index:0;display:block;text-align:center;font-size:${u(16.5)};font-weight:420;line-height:${u(28)};color:var(--dc-ink);font-variant-numeric:lining-nums;outline:none}
.dyc-day[data-h]{font-weight:560;cursor:default}
.dyc-day[data-today]{color:var(--dc-accent);font-weight:700}
.dyc-day[data-today]::before,.dyc-day[data-hot]::before{content:"";position:absolute;left:50%;top:50%;z-index:-1;width:${u(30)};height:${u(30)};translate:-50% -50%;border-radius:${u(11)}}
.dyc-day[data-today]::before{background:linear-gradient(145deg,var(--dc-raise-a),var(--dc-raise-b));box-shadow:${u(-3)} ${u(-3)} ${u(7)} var(--dc-r-glow),${u(3.5)} ${u(4)} ${u(7.5)} var(--dc-r-dark)}
.dyc-day[data-hot]:not([data-today])::before{background:var(--dc-sunk);box-shadow:inset ${u(2.5)} ${u(3)} ${u(6)} var(--dc-in-dark),inset ${u(-2.5)} ${u(-2.5)} ${u(5.5)} var(--dc-in-glow)}
.dyc-dots{position:absolute;left:0;right:0;bottom:${u(2.5)};display:flex;justify-content:center;gap:${u(3)}}
.dyc-dots i{display:block;width:${u(4)};height:${u(4)};border-radius:50%;background:var(--t,var(--dc-accent))}
.dyc-day[data-tip]::after{content:attr(data-tip);position:absolute;left:50%;bottom:calc(100% + ${u(4)});z-index:6;translate:-50% ${u(4)};padding:${u(7)} ${u(12)};border-radius:${u(12)};font-size:${u(13.5)};font-weight:480;line-height:1.25;white-space:nowrap;color:var(--dc-ink);background:linear-gradient(145deg,var(--dc-raise-a),var(--dc-raise-b));box-shadow:${u(-3)} ${u(-3)} ${u(8)} var(--dc-r-glow),${u(4)} ${u(5)} ${u(10)} var(--dc-r-dark);opacity:0;pointer-events:none;transition:opacity .15s ease,translate .15s ease}
.dyc-day[data-tip]:hover,.dyc-day[data-tip]:focus-visible{z-index:7}
.dyc-day[data-tip]:hover::after,.dyc-day[data-tip]:focus-visible::after{opacity:1;translate:-50% 0}
.dyc-day:focus-visible{outline:${u(2)} solid var(--dc-accent);outline-offset:${u(-3)};border-radius:${u(11)}}

/* the list of the holidays, pressed into the card too, with a raised chip for each date */
.dyc-listbox{margin-top:${u(26)};border-radius:${u(34)};padding:${u(20)} ${u(22)} ${u(14)}}
.dyc-listhead{display:flex;align-items:baseline;justify-content:space-between;padding:0 ${u(4)} ${u(12)};font-family:"DSP Geist Mono",var(--font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:${u(11)};font-weight:500;letter-spacing:${u(.8)};text-transform:uppercase;color:var(--dc-faint)}
.dyc-rows{columns:4;column-gap:${u(22)};margin:0;padding:0;list-style:none}
.dyc-row{display:flex;align-items:center;gap:${u(13)};margin-bottom:${u(4)};padding:${u(5)} ${u(4)};border-radius:${u(18)};break-inside:avoid}
.dyc-chip{flex:none;display:grid;align-content:center;justify-items:center;width:${u(48)};height:${u(48)};border-radius:${u(16)};transition:box-shadow .2s}
.dyc-chip b{font-size:${u(18)};font-weight:560;line-height:1;color:var(--dc-ink);font-variant-numeric:lining-nums}
.dyc-chip span{margin-top:${u(3)};font-family:"DSP Geist Mono",var(--font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:${u(9)};font-weight:500;letter-spacing:${u(.6)};text-transform:uppercase;color:var(--dc-accent)}
.dyc-text{min-width:0}
.dyc-title{display:block;font-size:${u(16.5)};font-weight:470;line-height:1.25;color:var(--dc-ink);transition:color .2s}
.dyc-kinds{display:flex;flex-wrap:wrap;gap:${u(2)} ${u(10)};margin-top:${u(3)}}
.dyc-kind{display:flex;align-items:center;gap:${u(6)};font-family:"DSP Geist Mono",var(--font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:${u(11.5)};color:var(--dc-soft)}
.dyc-kind i{width:${u(6.5)};height:${u(6.5)}}
.dyc-row[data-hot] .dyc-title{color:var(--dc-accent)}
.dyc-row[data-hot] .dyc-chip{box-shadow:${u(-8)} ${u(-8)} ${u(16)} var(--dc-r-glow),${u(9)} ${u(10)} ${u(17)} var(--dc-r-dark)}
.dyc-none{margin:0;padding:${u(10)} ${u(4)} ${u(14)};font-size:${u(16)};color:var(--dc-soft)}

@media (prefers-reduced-motion:reduce){.dyc-month{animation:none}.dyc-day[data-tip]::after{transition:none}}
`;
