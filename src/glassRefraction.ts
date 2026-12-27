// src/glassRefraction.ts   (dsp-shared)
//
// The "bending" of the glass lens (GlassSwitchButton.tsx) as plain arithmetic, so it can be tested alone. In the owner's video the lens bends what lies under it: the straight edge of the track curls outwards as it nears the rim of the lens.
// A browser can do this to the picture behind an element with an SVG displacement map; this file makes that map: a small picture, one pixel for each spot of the lens, whose red and green say how far to move sideways and up or down (128 = not at all).
// The pull is nothing in the middle of the lens and grows towards the rim, INWARDS along the line to the middle (each spot shows what lies a little nearer the middle, so the track edge steps outwards at the rim, as in the video) (the same on every side, so the lens is bent evenly all round). No random numbers: the same map every time.
// Exports: REFRACTION_W, REFRACTION_H, refractionMap(w, h), refractionDataUri() (browser only).

/** The size of the map picture. It is stretched to the size of the lens, so it need not be large. */
export const REFRACTION_W = 64;
export const REFRACTION_H = 80;

/** How squarish the lens is for this purpose (2 = an ellipse; the lens corners are rounder than a square, so a little over 2). */
const SHAPE = 2.6;
/** Where the pull starts, as a share of the way from the middle to the rim. */
const START = 0.55;

/** The map: width x height x 4 bytes (red, green, blue, alpha), row by row. Blue is always 128 and alpha 255. */
export function refractionMap(w = REFRACTION_W, h = REFRACTION_H): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = ((i + 0.5) / w) * 2 - 1;
      const v = ((j + 0.5) / h) * 2 - 1;
      const au = Math.abs(u), av = Math.abs(v);
      // "how far out" on the lens's own shape: 0 in the middle, 1 on the rim
      const r = Math.pow(Math.pow(au, SHAPE) + Math.pow(av, SHAPE), 1 / SHAPE);
      const pull = Math.min(1, Math.max(0, (r - START) / (1 - START))) ** 3;
      // the direction out from the middle: the slope of that shape (its gradient), made one unit long
      let gx = Math.pow(au, SHAPE - 1) * Math.sign(u), gy = Math.pow(av, SHAPE - 1) * Math.sign(v);
      const len = Math.hypot(gx, gy) || 1;
      gx /= len; gy /= len;
      const k = (j * w + i) * 4;
      out[k] = Math.round(128 - 127 * gx * pull);
      out[k + 1] = Math.round(128 - 127 * gy * pull);
      out[k + 2] = 128;
      out[k + 3] = 255;
    }
  }
  return out;
}

let cached: string | null = null;

/** The map as a picture address a browser can use (drawn once, kept). Needs a browser (canvas); gives "" anywhere else. */
export function refractionDataUri(): string {
  if (cached !== null) return cached;
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = REFRACTION_W;
  canvas.height = REFRACTION_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const data = refractionMap();
  const image = ctx.createImageData(REFRACTION_W, REFRACTION_H);
  image.data.set(data);
  ctx.putImageData(image, 0, 0);
  cached = canvas.toDataURL("image/png");
  return cached;
}
