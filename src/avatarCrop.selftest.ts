// src/avatarCrop.selftest.ts
// Run: npm test      (or: npx tsx src/avatarCrop.selftest.ts)
import { CROP_START, CROP_ZOOM_MAX, clampCrop, moveBy, shownSize, sourceSquare, zoomTo } from "./avatarCrop";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ""}`); } };
const done = () => { console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1); };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

// a wide picture 400 x 200
let r = sourceSquare(400, 200, CROP_START);
ok("at the start the window shows the middle square of a wide picture", near(r.side, 200) && near(r.sx, 100) && near(r.sy, 0));
ok("a wide picture is shown 2 windows wide and 1 high at zoom 1", near(shownSize(400, 200, 1).w, 2) && near(shownSize(400, 200, 1).h, 1));
r = sourceSquare(400, 200, zoomTo(400, 200, CROP_START, 2));
ok("zoom 2 shows half the side, still centred", near(r.side, 100) && near(r.sx, 150) && near(r.sy, 50));

// moving
let s = moveBy(400, 200, CROP_START, 5, 5);
ok("the picture cannot be dragged so far that the window leaves it", near(s.cx, 0.5) && near(s.cy, 0), JSON.stringify(s));
r = sourceSquare(400, 200, s);
ok("dragged all the way, the window shows the picture's left edge", near(r.sx, 0) && near(r.side, 200));
s = moveBy(400, 200, CROP_START, -5, 0);
ok("the other way shows the right edge", near(sourceSquare(400, 200, s).sx, 200));

// a tall picture
r = sourceSquare(100, 300, CROP_START);
ok("a tall picture starts on its middle square", near(r.side, 100) && near(r.sx, 0) && near(r.sy, 100));

// zoom keeps the spot under the middle
s = moveBy(400, 200, zoomTo(400, 200, CROP_START, 2), 0.3, 0);
const before = sourceSquare(400, 200, s);
const centreBefore = before.sx + before.side / 2;
const after = sourceSquare(400, 200, zoomTo(400, 200, s, 3));
ok("zooming keeps the same point of the picture under the window's middle (unless an edge stops it)", near(after.sx + after.side / 2, centreBefore), `${centreBefore} vs ${after.sx + after.side / 2}`);

// limits
ok("zoom is held between 1 and 4", clampCrop(400, 200, { zoom: 99, cx: 0, cy: 0 }).zoom === CROP_ZOOM_MAX && clampCrop(400, 200, { zoom: 0.1, cx: 0, cy: 0 }).zoom === 1);
let always = true;
for (const [w, h] of [[400, 200], [200, 400], [300, 300], [4000, 3000]])
  for (const zoom of [1, 1.7, 4])
    for (const m of [-9, -0.2, 0, 0.4, 9]) {
      const q = sourceSquare(w, h, clampCrop(w, h, { zoom, cx: m, cy: -m }));
      if (q.sx < -1e-6 || q.sy < -1e-6 || q.sx + q.side > w + 1e-6 || q.sy + q.side > h + 1e-6) always = false;
    }
ok("whatever the picture, zoom and push, the cut always lies inside the picture", always);
done();
