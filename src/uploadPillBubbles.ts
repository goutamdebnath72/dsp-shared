// dsp-shared/src/uploadPillBubbles.ts
//
// THE BUBBLES THAT RISE OFF THE "UPLOADED" PILL (my request, 2026-12-28: the upload animation of the video I was given).
// Four small bubbles come out at the pill's top right corner a little after the pill has closed up. I followed each one frame by frame on the video (30 frames a second, f178 is where the first two show) and wrote down where it is; between the written frames the position is a straight line, after the last written frame the bubble slows down, rises a little more and fades out.
// Pure numbers: u = pixels of the video, the pill's centre is (0, 0); t = frames since the bubbles began (video frame 178).

/** One written moment of a bubble: frame, x, y, diameter, opacity. */
type Key = [t: number, x: number, y: number, d: number, o: number];

const BUBBLES: Key[][] = [
  // the big one: comes up from the corner and rises, slowing down
  [[1.5, 72, -48.3, 5, 0], [2, 72, -48.3, 9.3, 1], [4, 70.7, -54.3, 9.3, 1], [6, 69.3, -60, 9.3, 1], [8, 68, -65, 9.3, 1], [10, 69.7, -69.3, 9.3, 1], [12, 70.7, -73, 9.3, 1], [14, 71.7, -75, 9.3, 1], [16, 72.3, -77.3, 9.3, 1], [18, 73, -79, 9.3, 1], [34, 75, -86, 9.3, 0.85], [60, 76, -92, 9.3, 0]],
  // the small one at the right: shows first, goes, and a second small one comes later and rises
  [[0, 75.3, -38.3, 5.5, 0], [0.7, 75.3, -38.3, 6.3, 1], [3, 75.3, -38.3, 6.3, 1], [4.5, 75.3, -38.3, 2, 0], [6, 74.7, -47.7, 4, 0], [7, 74.7, -52, 5, 0.85], [8, 74.7, -55, 6.3, 1], [10, 75.7, -62, 6.3, 1], [12, 76.7, -68.3, 6.3, 1], [14, 76.7, -74, 6.3, 1], [16, 75.7, -78.3, 6.3, 1], [18, 75, -82.3, 6.3, 1], [34, 76, -90, 6.3, 0.8], [60, 77, -95, 6.3, 0]],
  // the left one: waits at the corner, then rises
  [[0, 65.3, -38.3, 5, 0], [0.7, 65.3, -38.3, 7.3, 1], [9, 65.3, -38.3, 7.3, 1], [12, 66.3, -49, 7.3, 1], [14, 65.3, -55.3, 7.3, 1], [16, 64.7, -61.3, 7.3, 1], [18, 64, -67, 7.3, 1], [34, 63, -80, 7.3, 0.8], [60, 62, -90, 7.3, 0]],
];

/** How many bubbles there are. */
export const BUBBLE_COUNT = BUBBLES.length;

/** Where bubble `i` is `t` frames after the bubbles began; null when it is not to be seen. */
export function bubbleAt(i: number, t: number): { x: number; y: number; d: number; o: number } | null {
  const k = BUBBLES[i];
  if (!k || t < k[0][0] || t >= k[k.length - 1][0]) return null;
  let j = 1;
  while (j < k.length - 1 && k[j][0] < t) j++;
  const a = k[j - 1], b = k[j];
  const f = (t - a[0]) / (b[0] - a[0] || 1);
  const o = a[4] + (b[4] - a[4]) * f;
  if (o < 0.01) return null;
  return { x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, d: a[3] + (b[3] - a[3]) * f, o };
}
