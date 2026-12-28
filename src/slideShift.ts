// src/slideShift.ts   (dsp-shared: how far an item is moved from its place in the row by a translate or a transform, at this moment.)
//
// WHY (my request, 2026-12-28): the month tiles of the payslips lift 2px when the pointer is on them. A click on a tile finds it still lifted, so the sliding pill measured it 2px too high and, all through the slide, stood partly outside its clip box: its top border was cut while it moved
// and came back only when the page was measured again. The pill must stand where the item is in the row, not where a hover has lifted it, so the measuring (SlideTrack.place) takes this shift off the item's rectangle first.
// Only the move counts (a translate, or the move inside a matrix); a scale or a turn is not undone. Everything here is in px, as the browser reports computed values.

export interface Shift { x: number; y: number }

/** The CSS `translate` property as computed ("none", "0px -2px", "10% 5px"): a percentage is of the item's own width (x) or height (y). */
export function translateShift(translate: string, width: number, height: number): Shift {
  const t = translate.trim();
  if (!t || t === "none") return { x: 0, y: 0 };
  const part = (token: string | undefined, whole: number): number => {
    if (!token) return 0;
    const n = parseFloat(token);
    if (!Number.isFinite(n)) return 0;
    return token.endsWith("%") ? (n / 100) * whole : n;
  };
  const [x, y] = t.split(/\s+/);
  return { x: part(x, width), y: part(y, height) };
}

/** The move inside the CSS `transform` as computed ("none", "matrix(a, b, c, d, e, f)" or "matrix3d(…16 numbers…)"). */
export function transformShift(transform: string): Shift {
  const t = transform.trim();
  const m = /^matrix(3d)?\(([^)]*)\)$/.exec(t);
  if (!m) return { x: 0, y: 0 };
  const v = m[2].split(",").map((s) => parseFloat(s));
  const [x, y] = m[1] ? [v[12], v[13]] : [v[4], v[5]];
  return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
}

/** The whole move of an item from its place in the row: its `translate` and its `transform` added. */
export function itemShift(cs: { translate: string; transform: string }, width: number, height: number): Shift {
  const a = translateShift(cs.translate, width, height);
  const b = transformShift(cs.transform);
  return { x: a.x + b.x, y: a.y + b.y };
}
