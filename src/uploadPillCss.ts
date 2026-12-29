// dsp-shared/src/uploadPillCss.ts
//
// THE LOOK OF THE UPLOAD PILL (my request, 2026-12-28: the upload animation of the video I was given, one pill for all three apps).
// All sizes are in ONE unit, --dup-u, where 1 u is one pixel of the video (the pill is 334 u wide, 92 u high). Nothing here is written in px: the unit is a fraction of rem (0.04rem, so the pill is about 13 rem wide and its text about 1 rem), and it shrinks on a narrow screen so the pill always fits.
// The outline and the shapes are drawn by the component into one SVG (units of the SVG are u); the words are real text in this stylesheet's typeface, Inter in the weight of the video.
// The colours are variables on .dup; the dark palette is under [data-theme='dark'], as in the other shared pieces.

/** The typeface files each app serves from its own public/fonts/inter/ (the content security policy lets fonts come only from the app itself). */
export const UPLOAD_FONT_FILE = "/fonts/inter/inter-latin-600-normal.woff2";
/** Width of the pill in u (the room it needs on screen is a little more for the label that rides above it). */
export const UPLOAD_PILL_WIDTH_U = 334;
export const UPLOAD_UNIT_REM = 0.04;

export const UPLOAD_PILL_CSS = `
@font-face{font-family:"DSP Inter";font-style:normal;font-weight:600;font-display:swap;src:url("${UPLOAD_FONT_FILE}") format("woff2")}
.dup-zone{
  --dup-u:var(--dup-unit,min(${UPLOAD_UNIT_REM}rem,calc((100vw - 2rem) / 340)));
  --dup-ring:#2a88f2;--dup-fill:#d9e9ff;--dup-fill-over:#d3f4e2;--dup-ink:#0b1f3a;--dup-ink-over:#053b25;
  --dup-dash:#14935f;--dup-green:#14a05a;--dup-on-green:#f2fff6;--dup-pct:#5d7391;--dup-pct-warm:#b98310;--dup-pct-green:#16864a;
  --dup-page:#ffffff;--dup-page-line:#a9bdd6;--dup-badge:#e23a32;--dup-badge-on:#ffffff;--dup-ghost-badge:#e5827d;
  --dup-shadow:rgba(42,136,242,.42);--dup-edge:rgba(42,136,242,.5);--dup-bubble-hi:#c9f4de;--dup-bubble-lo:#6fcf9f;--dup-bubble-edge:#5fae88;
  --dup-red:#c4372c;--dup-red-fill:#fbe0dd;--dup-slim:0.4;
  position:relative;display:block;width:calc(var(--dup-u) * ${UPLOAD_PILL_WIDTH_U});max-width:100%;margin-inline:auto;
  padding:calc(var(--dup-u) * 56) 0 calc(var(--dup-u) * 24);
  font-family:"DSP Inter",var(--font-heading,system-ui),system-ui,sans-serif;font-weight:600;
  -webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;
}
[data-theme='dark'] .dup-zone{
  --dup-ring:#56c2ff;--dup-fill:#10294a;--dup-fill-over:#0c4a37;--dup-ink:#f4f9ff;--dup-ink-over:#e2fff0;
  --dup-dash:#7df0b6;--dup-green:#14a05a;--dup-on-green:#f2fff6;--dup-pct:#a9c6e6;--dup-pct-warm:#f2cb62;--dup-pct-green:#6fe0a0;
  --dup-page:#ffffff;--dup-page-line:#c3d2e6;--dup-badge:#e23a32;--dup-badge-on:#ffffff;--dup-ghost-badge:#e5827d;
  --dup-shadow:rgba(56,189,248,.5);--dup-edge:rgba(86,194,255,.55);--dup-bubble-hi:#b9f0d3;--dup-bubble-lo:#5cc794;--dup-bubble-edge:#d7f7e6;
  --dup-red:#ff9b91;--dup-red-fill:#4a1f26;--dup-slim:0.4;
}
/* the look of the video itself (cream pill, thick white ring): only the replay of the video asks for it */
.dup-zone[data-look='video'],[data-theme='dark'] .dup-zone[data-look='video']{
  --dup-ring:#fffbfb;--dup-fill:#e9e8e3;--dup-fill-over:#ddece1;--dup-ink:#14130e;--dup-ink-over:#0a140d;
  --dup-dash:#5d7268;--dup-green:#128546;--dup-on-green:#f2fff6;--dup-pct:#5e5b58;--dup-pct-warm:#a3822f;--dup-pct-green:#1b7a45;
  --dup-page:#ffffff;--dup-page-line:#d6d4d1;--dup-badge:#cf2a24;--dup-badge-on:#ffffff;--dup-ghost-badge:#d98c88;
  --dup-shadow:rgba(60,40,40,.07);--dup-edge:rgba(60,40,40,.07);--dup-bubble-hi:#dcf7ea;--dup-bubble-lo:#b4d9c6;--dup-bubble-edge:#8aa496;
  --dup-red:#c4372c;--dup-red-fill:#f2dedb;
  --dup-slim:1;
}
.dup{position:relative;width:calc(var(--dup-u) * ${UPLOAD_PILL_WIDTH_U});height:calc(var(--dup-u) * 92);max-width:100%;display:block;margin:0;padding:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer;outline:none;text-align:left}
.dup[disabled]{cursor:not-allowed;opacity:.5}
.dup-svg{position:absolute;left:50%;top:50%;width:calc(var(--dup-u) * 400);height:calc(var(--dup-u) * 260);margin-left:calc(var(--dup-u) * -200);margin-top:calc(var(--dup-u) * -150);overflow:visible;pointer-events:none}
.dup-zone[data-align='start']{margin-inline:0}
.dup-over{position:absolute;left:50%;top:calc(var(--dup-u) * 102);width:calc(var(--dup-u) * 400);height:calc(var(--dup-u) * 260);margin-left:calc(var(--dup-u) * -200);margin-top:calc(var(--dup-u) * -150);overflow:visible;pointer-events:none}
.dup-ringpath{fill:var(--dup-ring);filter:drop-shadow(0 calc(var(--dup-u) * 1) calc(var(--dup-u) * 1) var(--dup-edge)) drop-shadow(0 calc(var(--dup-u) * 7) calc(var(--dup-u) * 12) var(--dup-shadow))}
.dup-dashes{fill:none;stroke:var(--dup-dash);stroke-width:1.35;stroke-dasharray:7.3 3.35;stroke-linecap:butt}
.dup-fill{fill:var(--dup-fill-now)}
.dup-gapflare{fill:var(--dup-ring)}
.dup-t{position:absolute;left:50%;top:50%;margin:0;white-space:nowrap;pointer-events:none;font-size:calc(var(--dup-u) * 24.7);line-height:calc(var(--dup-u) * 30);letter-spacing:calc(var(--dup-u) * -1.48);color:var(--dup-ink)}
.dup-t[data-k='hint'],.dup-t[data-k='name'],.dup-t[data-k='done']{transform:translate(calc(var(--dup-u) * -59),calc(var(--dup-u) * -15.5))}
.dup-t[data-k='hint']{font-size:calc(var(--dup-u) * 24.7 * var(--dup-fit,1));letter-spacing:calc(var(--dup-u) * -1.48 * var(--dup-fit,1))}
.dup-t[data-k='done']{color:var(--dup-on-green);font-size:calc(var(--dup-u) * 22.2);letter-spacing:calc(var(--dup-u) * -0.38);transform:translate(calc(var(--dup-u) * (-37.5 + var(--dup-dx,0))),calc(var(--dup-u) * -15.5))}
.dup-pct{position:absolute;left:50%;top:50%;margin:0;pointer-events:none;white-space:nowrap;font-size:calc(var(--dup-u) * 19.5);line-height:calc(var(--dup-u) * 24);letter-spacing:calc(var(--dup-u) * -0.4);font-variant-numeric:tabular-nums;transform:translate(calc(var(--dup-u) * var(--dup-px,0) - 50%),calc(var(--dup-u) * -93.6))}
.dup-live{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.dup:focus-visible .dup-focus{opacity:1}
.dup-focus{position:absolute;left:calc(var(--dup-u) * -8);right:calc(var(--dup-u) * -8);top:calc(var(--dup-u) * -8);bottom:calc(var(--dup-u) * -8);border-radius:calc(var(--dup-u) * 54);box-shadow:0 0 0 calc(var(--dup-u) * 3) var(--dup-green);opacity:0;pointer-events:none;transition:opacity .15s}
@media (prefers-reduced-motion:reduce){.dup-zone{--dup-calm:1}}
`;
