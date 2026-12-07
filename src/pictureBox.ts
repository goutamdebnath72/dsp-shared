// src/pictureBox.ts   (dsp-shared)
//
// THE SIZE OF AN ENLARGED PICTURE, as pure CSS values: as large as the screen allows, never more than `maxScale` times the picture's own size, and ALWAYS the picture's own aspect ratio. The browser works it out from the
// window, so it follows every resize and every device with no measuring and no script (PictureModal.tsx uses it; any other enlarged view of a picture may too).
//   width  = the smallest of  (the window's width less its margins),  (the window's height less the room for the title and caption, times width / height),  (the picture's own width times maxScale)
//   height follows from the width by `aspect-ratio`, so the shape can never be squeezed or stretched.
import type { CSSProperties } from "react";

export interface PictureBoxOptions {
  /** How many times its own size a small picture may be shown (default 2). 1 = never above its real size. */
  maxScale?: number;
  /** Room kept free in the height of the window for the title line and the caption, in rem (default 8). */
  reserveRem?: number;
  /** Margin kept at each side of the window, in rem (default 1). */
  marginRem?: number;
}

/** Is this a picture size that can be shown (two positive, finite numbers)? */
export const hasPictureSize = (width: number, height: number): boolean => Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;

/** The width CSS of the enlarged picture (an expression for `width`). Throws nothing: an unknown size gives a plain full-width box. */
export function pictureBoxWidth(width: number, height: number, { maxScale = 2, reserveRem = 8, marginRem = 1 }: PictureBoxOptions = {}): string {
  if (!hasPictureSize(width, height)) return `calc(100vw - ${2 * marginRem}rem)`;
  const ratio = width / height;
  const cap = Math.max(1, maxScale) * width;
  return `min(calc(100vw - ${2 * marginRem}rem), calc((100dvh - ${reserveRem}rem) * ${ratio}), ${cap}px)`;
}

/** The style of the box that holds the enlarged picture: the width above and the picture's own aspect ratio. Whatever is put inside fills the box (h-full w-full), and so keeps the ratio. */
export function pictureBoxStyle(width: number, height: number, options?: PictureBoxOptions): CSSProperties {
  return { width: pictureBoxWidth(width, height, options), ...(hasPictureSize(width, height) ? { aspectRatio: `${width} / ${height}` } : {}) };
}
