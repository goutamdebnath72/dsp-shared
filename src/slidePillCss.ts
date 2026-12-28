// src/slidePillCss.ts
//
// THE STYLE OF THE SLIDING PILL (SlideTrack.tsx), my request 2026-12-28: only the MOTION comes from the video (src/slidePillCurves.ts); the colours, the corners and the text are the app's own, so every row of items keeps its look.
// A row that runs DOWN (a side menu) moves its pill the same way: the video measured only moves to the left and right, so the same two curves are laid on the top and the bottom edge (the edge in front is the bottom when the pill goes down).
// The pill is one element behind the items of a row. Its left and right edges are moved by two different easings (the edge in front and the edge behind, see the curves file), which stretches and squeezes it on its way, so no script runs while it moves: the browser does it all.
// Sizes: the position of the pill is measured by the script in rem (one unit for all the apps), nothing here is a pixel size.
// An app can change the look with classes on the pill (pillClassName) or with variables on the row: --dsl-bg (the pill's colour), --dsl-radius, --dsl-shadow, --dsl-pace (the speed: 1 is the video's slow motion, 0.42 its own speed).

import { SLIDE_LEAD, SLIDE_TRAIL, SLIDE_PACE, SLIDE_VIDEO_SECONDS, linearEasing } from "./slidePillCurves";

export const SLIDE_CSS = `
.dsl-track{--dsl-pace:${SLIDE_PACE};--dsl-dur:calc(${SLIDE_VIDEO_SECONDS}s * var(--dsl-pace));--dsl-lead:cubic-bezier(.34,1.56,.64,1);--dsl-trail:cubic-bezier(.34,1.3,.64,1)}
@supports (transition-timing-function:linear(0,1)){.dsl-track{--dsl-lead:${linearEasing(SLIDE_LEAD)};--dsl-trail:${linearEasing(SLIDE_TRAIL)}}}
.dsl-clip{position:absolute;z-index:0;left:0;top:0;width:var(--dsl-cw,100%);height:var(--dsl-ch,100%);overflow:clip;border-radius:inherit;pointer-events:none}
.dsl-pill{position:absolute;z-index:0;pointer-events:none;left:var(--dsl-l,0);right:var(--dsl-r,0);top:var(--dsl-t,0);bottom:var(--dsl-b,0);opacity:0}
/* the LOOK defaults (and the row's position: relative, so a row may be sticky or absolute) sit in the components layer (the plain blue only when an app gives the pill no classes at all, so a see-through gradient is not tinted by it), so an app's own classes on the pill or the row (Tailwind's bg-*, rounded-*, shadow-* utilities) win over them; styles outside any layer would beat every layered utility */
@layer components{.dsl-track{position:relative}.dsl-pill{border-radius:var(--dsl-radius,9999rem);box-shadow:var(--dsl-shadow,none)}.dsl-pill.dsl-plain{background:var(--dsl-bg,#0ea5e9)}}
.dsl-track[data-ready] .dsl-pill{opacity:1;transition:left var(--dsl-dur) var(--dsl-trail),right var(--dsl-dur) var(--dsl-lead),top calc(var(--dsl-pace) * .5s) ease,bottom calc(var(--dsl-pace) * .5s) ease,background-color calc(var(--dsl-pace) * .8s) ease,box-shadow calc(var(--dsl-pace) * .8s) ease,opacity .2s}
.dsl-track[data-ready][data-dir='left'] .dsl-pill{transition:left var(--dsl-dur) var(--dsl-lead),right var(--dsl-dur) var(--dsl-trail),top calc(var(--dsl-pace) * .5s) ease,bottom calc(var(--dsl-pace) * .5s) ease,background-color calc(var(--dsl-pace) * .8s) ease,box-shadow calc(var(--dsl-pace) * .8s) ease,opacity .2s}
.dsl-track[data-ready][data-axis='y'] .dsl-pill{transition:top var(--dsl-dur) var(--dsl-trail),bottom var(--dsl-dur) var(--dsl-lead),left calc(var(--dsl-pace) * .5s) ease,right calc(var(--dsl-pace) * .5s) ease,background-color calc(var(--dsl-pace) * .8s) ease,box-shadow calc(var(--dsl-pace) * .8s) ease,opacity .2s}
.dsl-track[data-ready][data-axis='y'][data-dir='up'] .dsl-pill{transition:top var(--dsl-dur) var(--dsl-lead),bottom var(--dsl-dur) var(--dsl-trail),left calc(var(--dsl-pace) * .5s) ease,right calc(var(--dsl-pace) * .5s) ease,background-color calc(var(--dsl-pace) * .8s) ease,box-shadow calc(var(--dsl-pace) * .8s) ease,opacity .2s}
.dsl-track[data-snap] .dsl-pill{transition:none!important}
/* the items stand in front of the pill; the text of the chosen one changes colour while the pill arrives (the other changes, such as a lift on hover, are not delayed; this rule is outside any layer, so it also decides for items that carry the Tailwind class named transition) */
.dsl-track [data-slide-item]{position:relative;z-index:1;transition-property:color,opacity,border-color,background-color,box-shadow,transform,translate;transition-duration:calc(var(--dsl-pace) * .6s);transition-delay:calc(var(--dsl-pace) * .2s),0s,0s,0s,0s,0s,0s}
@media (prefers-reduced-motion:reduce){.dsl-track .dsl-pill,.dsl-track [data-slide-item]{transition-duration:.01s!important;transition-delay:0s!important}}
`;
