// src/dateCalendarCss.ts
//
// THE LOOK OF THE SHARED CALENDAR (DateCalendar.tsx), copied from the calendar in the video I was given (my request, 2026-12-28): a soft card whose parts are either raised from it or pressed into it.
// Every size is a number of "u" (calc(var(--dc-u) * N)); 1 u is one pixel of the 720 x 900 video, and the card is 503 u wide. One variable, --dc-u, sizes the whole calendar, so nothing here is a pixel number and the whole card follows the page's own scale (rem):
// it is 25rem wide on a normal screen and shrinks to fit a narrow or a short one. Colours and shadows are variables for the light and the dark look; the dark look follows [data-theme='dark'] (the switch every app already has).
// The CSS is one string that DateCalendar puts in the page once (a <style href precedence> block), so an app needs no import line and no Tailwind class: the intranet (Tailwind 3), ESS and IMS (Tailwind 4) get the same card.

export const u = (n: number) => `calc(var(--dc-u) * ${n})`;
/** Where the numbers of the video are tuned: every length below is written as u(N), N being video pixels. */
export const CALENDAR_CARD_WIDTH_U = 503;
/** Rem per u on a normal screen: 25rem for a card of 503 u. */
export const CALENDAR_UNIT_REM = 25 / CALENDAR_CARD_WIDTH_U;

// Geometry shared with DateCalendar.tsx (it places the pill with these) and the self-test.
export const GEO = {
  trough: { width: 431, top: 38, row: 56, bottom: 6 },
  cell: 431 / 7,
  pill: { width: 45, height: 49, lift: 2.5 },
} as const;

/** The height of a row of years plus the gap under it, in u: the list of years (a scrolling column of rows of three) is made of rows this tall. */
export const YEAR_ROW_U = 72;

/** The files of the typeface of the video (Geist and Geist Mono, SIL Open Font License, cut down to what the calendar writes). Each app serves them from its own public/fonts/geist/ folder, the way it serves its other fonts (the content security policy lets fonts come only from the app itself). */
export const CALENDAR_FONT_FILES = { sans: "/fonts/geist/geist-calendar.woff2", mono: "/fonts/geist/geist-mono-calendar.woff2" } as const;

export const CALENDAR_CSS = `
@font-face{font-family:"DSP Geist";src:url("${CALENDAR_FONT_FILES.sans}") format("woff2");font-weight:300 600;font-style:normal;font-display:swap}
@font-face{font-family:"DSP Geist Mono";src:url("${CALENDAR_FONT_FILES.mono}") format("woff2");font-weight:400 500;font-style:normal;font-display:swap}
.dcal{--dc-u:var(--dc-unit,min(${CALENDAR_UNIT_REM}rem,calc((100vw - 2rem) / ${CALENDAR_CARD_WIDTH_U}),calc((100dvh - 2rem) / 740)));
--dc-ink:#33363d;--dc-big:#25282e;--dc-soft:#8a9097;--dc-off:#9a9da5;--dc-faint:#a9adb6;--dc-ghost:#b9bdc5;--dc-accent:#ff6e3b;
--dc-tr:.3s;--dc-card-a:#f3f5f7;--dc-card-b:#dae0e7;--dc-glow:rgba(255,255,255,.75);--dc-glow-near:rgba(255,255,255,.55);--dc-dark:rgba(100,112,140,.3);--dc-dark-near:rgba(100,112,140,.36);
--dc-in-dark:rgba(150,162,184,.55);--dc-in-glow:rgba(255,255,255,.95);
--dc-raise-a:#edf0f5;--dc-raise-b:#dfe3ea;--dc-r-glow:rgba(255,255,255,.95);--dc-r-dark:rgba(100,112,140,.42);--dc-sunk:rgba(110,124,150,.085);
position:relative;display:block;width:${u(CALENDAR_CARD_WIDTH_U)};box-sizing:border-box;color:var(--dc-ink);font-family:"DSP Geist",var(--font-heading,var(--font-sans,system-ui,-apple-system,"Segoe UI",sans-serif));font-size:${u(20)};line-height:1.2;text-align:left;
-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}
[data-theme='dark'] .dcal{--dc-ink:#e3e6eb;--dc-big:#eceff3;--dc-soft:#9aa1ab;--dc-off:#7d838d;--dc-faint:#626975;--dc-ghost:#4f5560;--dc-accent:#ff7a4a;
--dc-card-a:#33363d;--dc-card-b:#1f2126;--dc-glow:rgba(255,255,255,.05);--dc-glow-near:rgba(255,255,255,.05);--dc-dark:rgba(0,0,0,.45);--dc-dark-near:rgba(0,0,0,.5);
--dc-in-dark:rgba(0,0,0,.6);--dc-in-glow:rgba(255,255,255,.07);--dc-raise-a:#3b3e46;--dc-raise-b:#272a30;--dc-r-glow:rgba(255,255,255,.07);--dc-r-dark:rgba(0,0,0,.5);--dc-sunk:rgba(0,0,0,.18)}
.dcal[data-slow]{--dc-tr:.88s}
.dcal *{box-sizing:border-box}
:where(.dcal button){font:inherit;color:inherit;margin:0;padding:0;border:0;background:none;cursor:pointer;outline:none;-webkit-appearance:none;appearance:none}
.dcal button:focus-visible{outline:${u(2)} solid var(--dc-accent);outline-offset:${u(2)}}
.dcal button:disabled{cursor:not-allowed}

.dcal-card{position:relative;width:100%;padding:${u(37)} ${u(36)} ${u(38)};border-radius:${u(48)};background:linear-gradient(145deg,var(--dc-card-a),var(--dc-card-b));
box-shadow:${u(-8)} ${u(-14)} ${u(24)} var(--dc-glow-near),${u(-18)} ${u(-26)} ${u(58)} var(--dc-glow),${u(11)} ${u(7)} ${u(18)} var(--dc-dark-near),${u(20)} ${u(16)} ${u(44)} var(--dc-dark)}

/* the raised parts and the pressed-in parts */
.dcal-raise{background:linear-gradient(145deg,var(--dc-raise-a),var(--dc-raise-b));box-shadow:${u(-6)} ${u(-6)} ${u(14)} var(--dc-r-glow),${u(7)} ${u(8)} ${u(15)} var(--dc-r-dark)}
.dcal-sunk{background:var(--dc-sunk);box-shadow:inset ${u(5)} ${u(6)} ${u(12)} var(--dc-in-dark),inset ${u(-5)} ${u(-5)} ${u(11)} var(--dc-in-glow)}

/* the top row: Week | Month, and the round buttons */
.dcal-top{display:flex;align-items:center;justify-content:space-between;height:${u(45)}}
.dcal-seg{position:relative;display:flex;width:${u(265)};height:${u(45)};border-radius:${u(23)}}
.dcal-seg-pill{position:absolute;left:${u(2.5)};top:${u(2.5)};width:calc(50% - ${u(2.5)});height:${u(40)};border-radius:${u(20)};transition:transform .22s cubic-bezier(.4,0,.2,1) .3s}
.dcal[data-view='month'] .dcal-seg-pill{transform:translateX(100%)}
.dcal-seg button{position:relative;flex:1 1 0;padding-top:${u(3)};font-size:${u(14.8)};font-weight:500;color:var(--dc-off);transition:color .2s .3s}
.dcal[data-view='week'] .dcal-seg button:first-of-type,.dcal[data-view='month'] .dcal-seg button:last-of-type{color:var(--dc-ink)}
.dcal-tools{display:flex;align-items:center;gap:${u(12)}}
.dcal-round{display:grid;place-items:center;width:${u(45)};height:${u(45)};border-radius:50%;color:var(--dc-soft);transition:box-shadow .2s,transform .2s}
.dcal-round:active:not(:disabled){box-shadow:inset ${u(3)} ${u(3)} ${u(8)} var(--dc-in-dark),inset ${u(-3)} ${u(-3)} ${u(8)} var(--dc-in-glow)}
.dcal-round svg{width:${u(12)};height:${u(11.4)}}
.dcal-tool svg{margin-top:${u(3)}}
.dcal-step{width:${u(34)};height:${u(34)}}
.dcal-step svg{width:${u(14)};height:${u(14)};margin-top:0}
.dcal-round:disabled{opacity:.4}

/* the big day and its names */
.dcal-head{position:relative;height:${u(169)}}
.dcal-layer{position:absolute;inset:0}
.dcal-layer[data-leave]{animation:dcal-out .2s cubic-bezier(.4,0,.6,1) .03s forwards;pointer-events:none}
.dcal-layer[data-enter]{animation:dcal-in .46s cubic-bezier(.45,.05,.55,.95) .3s backwards}
.dcal-event .dcal-layer[data-leave]{animation-duration:.18s}
.dcal-event .dcal-layer[data-enter]{animation-duration:.2s;animation-delay:.12s}
@keyframes dcal-out{to{opacity:0}}
@keyframes dcal-in{from{opacity:0}}
.dcal-big,.dcal-meta{position:absolute}
.dcal-big{left:${u(-4)};top:${u(26)};font-size:${u(118.5)};font-weight:300;line-height:1;letter-spacing:${u(-3)};color:var(--dc-big);font-variant-numeric:lining-nums}
.dcal-meta{right:${u(-1)};top:${u(61)};text-align:right}
.dcal-meta b{display:block;font-size:${u(20.7)};font-weight:520;line-height:1.2;color:var(--dc-ink)}
.dcal-meta .dcal-label{display:flex;justify-content:flex-end;margin:${u(3)} ${u(-5)} 0 auto;font-size:${u(19)};font-weight:430;line-height:1.2;color:var(--dc-ink)}
.dcal-label button{padding:${u(3)} ${u(5)};border-radius:${u(9)};cursor:pointer;transition:color .2s}
.dcal-yearbtn{position:absolute;right:0;top:${u(16)}}
/* with the year button under Today the day's name and the month go down a little, so the button does not crowd them */
.dcal[data-year] .dcal-meta{top:${u(78)}}
.dcal-yearbtn svg{width:${u(15)};height:${u(15)};margin-top:0}
.dcal-label .dcal-lm{font-weight:580}
.dcal-label .dcal-ly{margin-left:${u(-6)}}
.dcal-label button:hover,.dcal-label button[aria-expanded='true']{color:var(--dc-ink)}
.dcal-label button[aria-expanded='true']{color:var(--dc-accent)}

/* the week strip that opens into the month */
.dcal-trough{position:relative;width:100%;padding-bottom:${u(GEO.trough.bottom)};border-radius:${u(34)}}
.dcal-dow{font-family:"DSP Geist Mono",var(--font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);display:grid;grid-template-columns:repeat(7,1fr);height:${u(38)};padding-top:${u(13)};font-size:${u(10)};font-weight:500;letter-spacing:${u(.5)};text-align:center;line-height:${u(26)};color:var(--dc-faint)}
.dcal-dow i{font-style:normal}
.dcal-dow i:nth-child(7n+1),.dcal-dow i:nth-child(7n){color:var(--dc-accent);opacity:.75}
.dcal-clip{position:relative;overflow:hidden;transition:height var(--dc-tr) cubic-bezier(.6,.1,.3,.9)}
.dcal-pilltrack{position:absolute;left:0;top:${u(GEO.trough.top)};width:100%;height:0;transition:transform var(--dc-tr) cubic-bezier(.6,.1,.3,.9);pointer-events:none}
.dcal-rows{position:relative;transition:transform var(--dc-tr) cubic-bezier(.6,.1,.3,.9)}
.dcal-row{display:grid;grid-template-columns:repeat(7,1fr);height:${u(GEO.trough.row)};transition:opacity .22s ease .3s}
.dcal[data-view='week'] .dcal-row:not([data-here]){opacity:0;pointer-events:none}
.dcal-day{position:relative;display:block;height:100%;text-align:center;font-size:${u(19.6)};font-weight:420;color:var(--dc-ink);font-variant-numeric:lining-nums}
.dcal-day>span{position:absolute;left:0;right:0;top:${u(GEO.pill.lift + GEO.pill.height / 2 - 12.25)};line-height:${u(24)}}
.dcal-day[data-out]{color:var(--dc-ghost)}
.dcal-day[data-today]>span{font-weight:700}
.dcal-day:disabled{opacity:.35}
.dcal-dots{position:absolute;left:0;right:0;top:${u(40)};display:flex;justify-content:center;gap:${u(4)}}
.dcal-dots i{display:block;width:${u(3.4)};height:${u(3.4)};opacity:.85;border-radius:50%;background:var(--dc-accent)}
.dcal-pill{position:absolute;left:0;top:0;width:${u(GEO.pill.width)};height:${u(GEO.pill.height)};border-radius:${u(17)};pointer-events:none;transition:transform .26s cubic-bezier(.1,.9,.9,.9),opacity .2s}
.dcal-pill[data-none]{opacity:0}
.dcal-pill-ink .dcal-day{color:var(--dc-accent);font-weight:560}
.dcal-pill-clip{position:absolute;inset:0;overflow:hidden;border-radius:inherit}
.dcal-pill-face{position:absolute;inset:0;border-radius:inherit}
.dcal-pill-face[data-run]{animation:dcal-stretch .3s ease-out}
.dcal-pill-clip[data-run]{animation:dcal-ink .26s linear backwards}
@keyframes dcal-stretch{0%{transform:scaleX(1)}22%{transform:scaleX(1.3)}60%{transform:scaleX(1.22)}100%{transform:scaleX(1)}}
@keyframes dcal-ink{0%,72%{opacity:0}100%{opacity:1}}
.dcal-pill-ink{position:absolute;left:0;top:0;color:var(--dc-accent);transition:transform .26s cubic-bezier(.1,.9,.9,.9)}
.dcal-pill-ink .dcal-row{opacity:1!important}

/* the months of a year (the month under the day's name pressed) or a page of twelve years (the year pressed), shown over the strip (not in the video: a date box needs a way to jump years) */
.dcal-trough>.dcal-dow,.dcal-trough>.dcal-clip,.dcal-trough>.dcal-pilltrack{transition:opacity .2s ease,height var(--dc-tr) cubic-bezier(.6,.1,.3,.9),transform var(--dc-tr) cubic-bezier(.6,.1,.3,.9)}
.dcal[data-pane] .dcal-dow,.dcal[data-pane] .dcal-clip,.dcal[data-pane] .dcal-pilltrack{opacity:0;pointer-events:none}
.dcal-months,.dcal-years{position:absolute;inset:${u(14)} ${u(8)} ${u(10)};display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(4,1fr);gap:${u(4)};opacity:0;pointer-events:none;transition:opacity .2s ease}
/* the years are a long list that scrolls up and down (wheel, finger, arrows, keys) with no scroll bar; the list fades at its top and bottom edge to show there is more */
.dcal-years{inset:0;border-radius:inherit;padding:${u(14)} ${u(8)} ${u(10)};grid-template-rows:none;grid-auto-rows:${u(YEAR_ROW_U - 4)};align-content:start;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;-ms-overflow-style:none;scroll-snap-type:y proximity;scroll-padding:${u(14)} 0 ${u(10)};
-webkit-mask-image:linear-gradient(to bottom,transparent,#000 ${u(24)},#000 calc(100% - ${u(24)}),transparent);mask-image:linear-gradient(to bottom,transparent,#000 ${u(24)},#000 calc(100% - ${u(24)}),transparent)}
.dcal-years::-webkit-scrollbar{display:none;width:0;height:0}
.dcal-year{scroll-snap-align:start}
.dcal[data-pane='months'] .dcal-months,.dcal[data-pane='years'] .dcal-years{opacity:1;pointer-events:auto;transition-delay:.1s}
.dcal-month,.dcal-year{border-radius:${u(17)};font-size:${u(19.6)};font-weight:420;color:var(--dc-ink);transition:color .2s}
.dcal-month[aria-pressed='true'],.dcal-year[aria-pressed='true']{color:var(--dc-accent);font-weight:560;background:linear-gradient(145deg,var(--dc-raise-a),var(--dc-raise-b));box-shadow:${u(-6)} ${u(-6)} ${u(14)} var(--dc-r-glow),${u(7)} ${u(8)} ${u(15)} var(--dc-r-dark)}
.dcal-month:disabled,.dcal-year:disabled{opacity:.3}

/* the line of the day: what is on, and the + */
.dcal-foot{display:flex;align-items:center;justify-content:space-between;margin-top:${u(22)}}
.dcal-event{position:relative;flex:0 0 ${u(355)};height:${u(60)};border-radius:${u(30)};overflow:hidden}
.dcal-event-in{display:flex;align-items:center;padding-top:${u(4)}}
.dcal-event-bar{flex:none;width:${u(3.5)};height:${u(21)};margin-left:${u(16)};border-radius:${u(2)};background:var(--dc-accent)}
.dcal-event-time{flex:none;margin-left:${u(11)};font-family:"DSP Geist Mono",var(--font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:${u(12.3)};color:var(--dc-soft)}
.dcal-event-title{flex:none;margin-left:${u(11)};font-size:${u(14.8)};font-weight:460;color:var(--dc-ink);white-space:nowrap}
.dcal-event-note{flex:none;margin-left:${u(9)};font-size:${u(13)};color:var(--dc-faint);white-space:nowrap}
.dcal-event-none{margin-left:${u(19)};font-size:${u(15)};color:var(--dc-soft)}
.dcal-add{display:grid;place-items:center;width:${u(62)};height:${u(62)};border-radius:50%;color:var(--dc-accent);transition:box-shadow .2s}
.dcal-foot[data-idle]{opacity:.5}
.dcal-add[data-off]{opacity:.6;cursor:not-allowed}
.dcal-foot[data-idle] .dcal-add{opacity:1}
.dcal-add:active{box-shadow:inset ${u(3)} ${u(3)} ${u(8)} var(--dc-in-dark),inset ${u(-3)} ${u(-3)} ${u(8)} var(--dc-in-glow)}
.dcal-add svg{width:${u(20)};height:${u(20)}}

.dcal-pop-in{animation:dcal-pop .24s cubic-bezier(.2,.8,.2,1) backwards;transform-origin:0 0}
.dcal-pop-in[data-side='above']{transform-origin:0 100%;animation-name:dcal-pop-up}
@keyframes dcal-pop{from{opacity:0;transform:translateY(-.6rem) scale(.97)}}
@keyframes dcal-pop-up{from{opacity:0;transform:translateY(.6rem) scale(.97)}}

@media (prefers-reduced-motion:reduce){.dcal *{transition-duration:.01s!important;transition-delay:0s!important}}
`;
