// src/pixelThemeSwitch.ts   (dsp-shared)
//
// The pictures of the light/dark switch (ThemeToggle.tsx) as plain data, so they can be tested alone: the pixels of the moon and of the sun, and where each pixel goes when it is "loose" during the change.
// Everything is a fixed formula (no Math.random), so the server and the browser draw exactly the same thing.
// Exports: Pix, PIXEL_GRID, MOON, SUN, scatterOf(index, salt).

export type PixTone = "lit" | "dim" | "core" | "ray" | "spark";
export type Pix = { x: number; y: number; tone: PixTone };

/** Both pictures sit on a square of this many pixels a side (the SVG viewBox). */
export const PIXEL_GRID = 18;

/** A repeatable number in 0..1 from a counter and a salt. */
export function unit(n: number, salt: number): number {
  const s = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** The moon: a 12 x 12 disc; the part NOT covered by a second, shifted disc is the bright crescent, the covered part stays dim. Plus a plus-shaped sparkle and two single stars, top right. */
function moonPixels(): Pix[] {
  const out: Pix[] = [];
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      if ((x - 5.5) ** 2 + (y - 5.5) ** 2 > 6.1 ** 2) continue;
      const covered = (x - 8.4) ** 2 + (y - 3.1) ** 2 <= 5.3 ** 2;
      out.push({ x: x + 1, y: y + 3, tone: covered ? "dim" : "lit" });
    }
  }
  for (const [x, y] of [[14, 3], [13, 3], [15, 3], [14, 2], [14, 4]]) out.push({ x, y, tone: "spark" });
  out.push({ x: 16, y: 6, tone: "dim" }, { x: 12, y: 1, tone: "dim" });
  return out;
}

/** The sun's centre pixel (the middle of its round core) and how far the whole picture is moved so that centre lands on the exact middle of the knob: the centre pixel spans 8..9, its middle is 8.5, the middle of the square is 9. ThemeToggle.tsx applies it as a translate. */
export const SUN_CENTRE = 8;
export const SUN_SHIFT = PIXEL_GRID / 2 - (SUN_CENTRE + 0.5);

/** The sun: a round core and eight rays, all placed by whole-pixel steps from the centre pixel, so the picture is the same on all four sides (two squares on the straight rays, two on the slanting ones). */
function sunPixels(): Pix[] {
  const out: Pix[] = [];
  const c = SUN_CENTRE;
  for (let y = 0; y < 17; y++) {
    for (let x = 0; x < 17; x++) {
      if ((x - c) ** 2 + (y - c) ** 2 <= 3.7 ** 2) out.push({ x, y, tone: "core" });
    }
  }
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    for (const r of [5, 6]) out.push({ x: c + dx * r, y: c + dy * r, tone: "ray" });
  }
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    for (const r of [4, 5]) out.push({ x: c + dx * r, y: c + dy * r, tone: "ray" });
  }
  return out;
}

export const MOON: readonly Pix[] = moonPixels();
export const SUN: readonly Pix[] = sunPixels();

/** Where pixel number `index` of a picture is when loose (dx, dy in pixel widths, away from the middle) and how long it waits before settling (seconds, 0 to 0.22). */
export function scatterOf(index: number, salt: number): { dx: number; dy: number; delay: number } {
  const angle = unit(index, salt) * Math.PI * 2;
  const dist = 4 + unit(index, salt + 1) * 9;
  return { dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist, delay: unit(index, salt + 2) * 0.22 };
}
