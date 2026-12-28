// src/neonCss.ts
//
// THE NEON HOVER BUTTON, my request 2026-12-28: copied from the card "Neon - Cyberpunk neon effect" of my video "neon on hover.mp4" (I measured it frame by frame, 30 per second).
// Idle: a black button, a thick #00ffcc border, #00ffcc capital letters. On hover (0.2 s ease, the same on the way back): the button fills with #00ffcc, the letters turn black and three glows of the same colour spread round it.
// What I measured: the transition is "all 0.2s ease"; the glow of the card's own code (10, 30 and 70) is too wide for the picture of the video, the video's light fits 5, 15 and 40 (the strength of the glow at 6, 14, 28, 50 and 80 video pixels from the edge: video 161/111/68/37/24, this CSS rendered at the same scale 169/112/64/37/22).
// Every size is in rem (the video's 13px letters, 2px border, 6px corners, 28px side space are 0.8125, 0.125, 0.375 and 1.75 rem).
// Use: <Button variant="neon">Raise</Button> (src/Button.tsx), or put the class NEON_CLASS on any other button or link and render <NeonStyle /> once on the page. The colour can change with the variable --dsn-color (a class like [--dsn-color:#ff2e88]), the letters on hover with --dsn-ink.
// ONLY ON A DARK PAGE (my remark, 2026-12-28: it looks good on a dark background and not on a light one): the rules are scoped to [data-theme='dark'], so on the light theme (and in the intranet, which has no dark theme) a button that carries NEON_CLASS keeps the look of its own classes. A button that should be neon must therefore ALSO keep its normal classes (Button variant="neon" is the primary look plus the neon class).
// The style sits outside any layer on purpose: it must win over the Tailwind utilities of the button's size (rounded-2xl, font-semibold ...), and over a page rule that turns every hovered button's text blue (the intranet's globals.css), hence the !important on the hover letters.

export const NEON_CLASS = "dsn";

export const NEON_CSS = `
[data-theme='dark'] .dsn{--dsn-color:#00ffcc;--dsn-ink:#000;--dsn-base:#000;box-sizing:border-box;border:.125rem solid var(--dsn-color);border-radius:.375rem;background:var(--dsn-base);color:var(--dsn-color);font-size:.8125rem;font-weight:500;text-transform:uppercase;letter-spacing:normal;padding-inline:1.75rem;box-shadow:0 0 0 transparent;transition:all .2s ease;cursor:pointer}
[data-theme='dark'] .dsn:hover:not(:disabled):not([aria-disabled='true']){color:var(--dsn-ink)!important;background:var(--dsn-color);box-shadow:0 0 .3125rem var(--dsn-color),0 0 .9375rem var(--dsn-color),0 0 2.5rem var(--dsn-color);translate:none;transform:none}
[data-theme='dark'] .dsn:disabled,[data-theme='dark'] .dsn[aria-disabled='true']{cursor:not-allowed}
@media (prefers-reduced-motion:reduce){[data-theme='dark'] .dsn{transition-duration:.01s}}
`;
