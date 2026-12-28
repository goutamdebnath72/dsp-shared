// dsp-shared/src/uploadPillShape.ts
//
// THE OUTLINE OF THE UPLOAD PILL (my request, 2026-12-28: the upload animation of the video I was given, one pill for all three apps).
// The pill is a capsule that can grow soft bulbs (the tongue that rises towards a file being dragged over it, the round tile that carries the file along while it is sent). A bulb melts into the capsule with a smooth neck, like a drop of water joining a puddle.
// To get those necks exactly I describe the whole outline as ONE distance field (a "smooth union" of rounded boxes) and cut it at two heights with marching squares: at 0 it is the white outer ring, at -inset it is the grey (or green) fill inside it, and the dashed outline of a file held over the pill runs along the same line.
// Everything here is pure (numbers in, text out), in the unit of the video: 1 u = one pixel of the video, the pill's centre is (0, 0). The component turns u into rem.

/** A rounded bulb on the capsule; coordinates in u from the pill's centre (y grows downwards). */
export interface Bulb { cx: number; top: number; bottom: number; hw: number; r: number }

/** The outer (white) outline: the capsule's half width and height, its bulbs and the radius of the necks between them. */
export interface PillShape { hw: number; hh: number; bulbs: Bulb[]; k: number }

/** The capsule at rest, measured on the video: 334 x 92 u outside (185 to 518, 674 to 766), a ring of 7 u round the fill. */
export const CAPSULE_HALF_W = 167;
export const CAPSULE_HALF_H = 46;
export const RING = 7;

function roundedBox(px: number, py: number, cx: number, cy: number, hx: number, hy: number, r: number): number {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** Polynomial smooth minimum: the union of two shapes with a neck of radius about k between them. */
export function smoothMin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Signed distance to the outer outline (negative inside). */
export function distance(px: number, py: number, s: PillShape): number {
  let d = roundedBox(px, py, 0, 0, s.hw, s.hh, s.hh);
  for (const b of s.bulbs) {
    const hy = Math.max(0.01, (b.bottom - b.top) / 2);
    d = smoothMin(d, roundedBox(px, py, b.cx, (b.top + b.bottom) / 2, b.hw, hy, Math.min(b.r, hy, b.hw)), s.k);
  }
  return d;
}

export type Point = [number, number];

/** Marching squares on the distance field: every closed line where the field equals one of `levels`, one list of lines per level. */
export function outlines(s: PillShape, levels: number[], step = 2): Point[][][] {
  const reach = Math.max(s.hw, ...s.bulbs.map((b) => Math.abs(b.cx) + b.hw)) + 14;
  const tall = Math.max(s.hh, ...s.bulbs.map((b) => Math.max(Math.abs(b.top), Math.abs(b.bottom)))) + 14;
  const nx = Math.ceil((2 * reach) / step) + 1;
  const ny = Math.ceil((2 * tall) / step) + 1;
  const x0 = -reach, y0 = -tall;
  const field = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[j * nx + i] = distance(x0 + i * step, y0 + j * step, s);
  return levels.map((level) => trace(field, nx, ny, x0, y0, step, level));
}

function trace(f: Float32Array, nx: number, ny: number, x0: number, y0: number, step: number, level: number): Point[][] {
  // an edge is named by its lower-left corner and its direction: horizontal 2*(j*nx+i), vertical 2*(j*nx+i)+1
  const at = (i: number, j: number) => f[j * nx + i] - level;
  const pointOn = (id: number): Point => {
    const dir = id & 1, cell = id >> 1, i = cell % nx, j = (cell - i) / nx;
    const a = at(i, j);
    if (dir === 0) { const b = at(i + 1, j); const t = a / (a - b); return [x0 + (i + t) * step, y0 + j * step]; }
    const b = at(i, j + 1); const t = a / (a - b);
    return [x0 + i * step, y0 + (j + t) * step];
  };
  const next = new Map<number, number[]>();
  const link = (a: number, b: number) => {
    (next.get(a) ?? next.set(a, []).get(a)!).push(b);
    (next.get(b) ?? next.set(b, []).get(b)!).push(a);
  };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = at(i, j) < 0, b = at(i + 1, j) < 0, c = at(i + 1, j + 1) < 0, d = at(i, j + 1) < 0;
    const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (code === 0 || code === 15) continue;
    const base = j * nx + i;
    const top = 2 * base, left = 2 * base + 1, right = 2 * (base + 1) + 1, bottom = 2 * (base + nx);
    switch (code) {
      case 1: case 14: link(top, left); break;
      case 2: case 13: link(top, right); break;
      case 3: case 12: link(left, right); break;
      case 4: case 11: link(right, bottom); break;
      case 6: case 9: link(top, bottom); break;
      case 7: case 8: link(left, bottom); break;
      case 5: case 10: {
        // two corners of the same sign face each other: the middle of the cell decides which way the line goes
        const mid = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4 < 0;
        if ((code === 5) === mid) { link(top, right); link(left, bottom); } else { link(top, left); link(right, bottom); }
        break;
      }
    }
  }
  const loops: Point[][] = [];
  const seen = new Set<number>();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const ring: Point[] = [];
    let prev = -1, cur = start;
    for (let guard = 0; guard < 100000; guard++) {
      seen.add(cur);
      ring.push(pointOn(cur));
      const nb = next.get(cur)!;
      const nxt = nb[0] !== prev ? nb[0] : nb[1] ?? nb[0];
      if (nxt === start || nxt === undefined) break;
      prev = cur; cur = nxt;
    }
    if (ring.length > 3) loops.push(canonical(ring));
  }
  return loops;
}

/** The same loop every time: clockwise on screen, starting at the point furthest to the right on the pill's middle line, so a dashed line keeps its dashes where they are while the shape changes. */
function canonical(ring: Point[]): Point[] {
  let area = 0;
  for (let i = 0; i < ring.length; i++) { const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length]; area += ax * by - bx * ay; }
  const ordered = area < 0 ? ring.slice().reverse() : ring;
  let best = 0, score = -Infinity;
  ordered.forEach(([x, y], i) => { const v = x - Math.abs(y) * 8; if (v > score) { score = v; best = i; } });
  return ordered.slice(best).concat(ordered.slice(0, best));
}

/** One outline as SVG path text (closed). */
export function pathOf(loops: Point[][]): string {
  return loops.map((ring) => "M" + ring.map(([x, y]) => `${Math.round(x * 20) / 20} ${Math.round(y * 20) / 20}`).join("L") + "Z").join("");
}
