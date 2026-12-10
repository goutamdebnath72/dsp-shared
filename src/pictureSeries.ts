// src/pictureSeries.ts   (dsp-shared: the ONE way a SERIES of pictures (the steps of a guide, the pages of a gallery) is walked in the enlarged view, for every app.)
//
// Pure rules + one hook. The picture itself and the arrows are drawn by PictureModal (its `series` setting); this is only the bookkeeping: which picture of the series is open, and the step to the one before or after.
//   const series = usePictureSeries(steps);                    // steps: any list; each item is one picture
//   <Card onClick={() => series.openAt(i)} />                  // open picture number i (0 is the first)
//   {series.item && <PictureModal open={series.isOpen} onOpenChange={(o) => !o && series.close()} series={series.modalSeries} ...>{picture of series.item}</PictureModal>}
// The ends do not wrap: the first picture has no "before" and the last no "after" (the arrow shows, dimmed, so the reader sees where the series ends). The item stays available while the modal fades out, so the picture never vanishes before its layer.

import { useCallback, useMemo, useRef, useState } from "react";

export type SeriesDirection = -1 | 1;

/** The picture to show after a step: the same one when there is nothing further in that direction (or the index is not a picture of the series). */
export function stepSeries(index: number, count: number, direction: SeriesDirection): number {
  if (!Number.isInteger(index) || index < 0 || index >= count) return index;
  return Math.min(count - 1, Math.max(0, index + direction));
}

export interface SeriesPosition {
  /** 1-based number of the open picture, and how many there are. */
  number: number;
  count: number;
  hasPrev: boolean;
  hasNext: boolean;
  /** "2 / 5" */
  label: string;
}

export function seriesPosition(index: number, count: number): SeriesPosition {
  return { number: index + 1, count, hasPrev: index > 0, hasNext: index < count - 1, label: `${index + 1} / ${count}` };
}

export interface PictureSeries<T> {
  isOpen: boolean;
  /** The open picture's item (kept while the modal fades out); null before anything was ever opened. */
  item: T | null;
  index: number;
  openAt: (index: number) => void;
  close: () => void;
  prev: () => void;
  next: () => void;
  /** What PictureModal's `series` setting takes. */
  modalSeries: { index: number; count: number; onPrev: () => void; onNext: () => void };
}

export function usePictureSeries<T>(items: readonly T[]): PictureSeries<T> {
  const [open, setOpen] = useState<number | null>(null);
  const shown = useRef(-1);
  if (open !== null) shown.current = open;
  const index = open ?? Math.max(0, shown.current);
  const count = items.length;
  const openAt = useCallback((i: number) => setOpen(i >= 0 && i < count ? i : null), [count]);
  const close = useCallback(() => setOpen(null), []);
  const go = useCallback((d: SeriesDirection) => setOpen((cur) => (cur === null ? cur : stepSeries(cur, count, d))), [count]);
  const prev = useCallback(() => go(-1), [go]);
  const next = useCallback(() => go(1), [go]);
  return useMemo(
    () => ({ isOpen: open !== null, item: shown.current >= 0 ? (items[index] ?? null) : null, index, openAt, close, prev, next, modalSeries: { index, count, onPrev: prev, onNext: next } }),
    [open, items, index, count, openAt, close, prev, next],
  );
}
