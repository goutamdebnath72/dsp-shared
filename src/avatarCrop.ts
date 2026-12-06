// src/avatarCrop.ts   (dsp-shared)
//
// The arithmetic of choosing which part of a picture becomes the round avatar: no screen, no canvas, so it is tested alone (avatarCrop.selftest.ts).
// The round window ("the mask") is the unit: its diameter is 1. The picture is laid under it so that its SHORTER side is `zoom` windows long (zoom 1 = the shorter side just fills the window).
// `cx`, `cy` say where the CENTRE of the picture is, measured from the centre of the window, in windows. The window must always stay inside the picture, so there is never an empty corner in the avatar.
// Used by AvatarCropper (the screen) and avatarPicture (the final cut).

export const CROP_ZOOM_MIN = 1;
export const CROP_ZOOM_MAX = 4;
export const CROP_ZOOM_STEP = 0.01;
/** How much one notch of the mouse wheel zooms (per pixel of wheel travel). */
export const CROP_WHEEL_ZOOM = 0.0015;
/** One arrow-key press moves the picture by this much of the window. */
export const CROP_KEY_MOVE = 0.03;

export interface CropState {
  zoom: number;
  cx: number;
  cy: number;
}

/** Start: the picture's middle under the window, shorter side filling it. */
export const CROP_START: CropState = { zoom: CROP_ZOOM_MIN, cx: 0, cy: 0 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The picture's width and height as a number of windows. */
export function shownSize(w: number, h: number, zoom: number): { w: number; h: number } {
  const shorter = Math.min(w, h);
  return { w: (w / shorter) * zoom, h: (h / shorter) * zoom };
}

/** The nearest state that keeps the window inside the picture. */
export function clampCrop(w: number, h: number, s: CropState): CropState {
  const zoom = clamp(s.zoom, CROP_ZOOM_MIN, CROP_ZOOM_MAX);
  const size = shownSize(w, h, zoom);
  const maxX = (size.w - 1) / 2;
  const maxY = (size.h - 1) / 2;
  return { zoom, cx: clamp(s.cx, -maxX, maxX), cy: clamp(s.cy, -maxY, maxY) };
}

/** Zoom to a new level keeping the same spot of the picture under the middle of the window. */
export function zoomTo(w: number, h: number, s: CropState, zoom: number): CropState {
  const next = clamp(zoom, CROP_ZOOM_MIN, CROP_ZOOM_MAX);
  const k = next / s.zoom;
  return clampCrop(w, h, { zoom: next, cx: s.cx * k, cy: s.cy * k });
}

/** Move the picture by (dx, dy) windows. */
export function moveBy(w: number, h: number, s: CropState, dx: number, dy: number): CropState {
  return clampCrop(w, h, { ...s, cx: s.cx + dx, cy: s.cy + dy });
}

/** The square of the ORIGINAL picture (in its own pixels) that lies under the window: what the avatar is cut from. */
export function sourceSquare(w: number, h: number, s: CropState): { sx: number; sy: number; side: number } {
  const side = Math.min(w, h) / s.zoom;
  return { sx: w / 2 - s.cx * side - side / 2, sy: h / 2 - s.cy * side - side / 2, side };
}
