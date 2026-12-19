"use client";

// src/PictureLightbox.tsx   (dsp-shared: A PICTURE OPENED FROM A CARD OR A LIST, in the same viewer as every other enlarged picture of every app, WITH THE ARROWS FOR THE OTHER PICTURES OF ITS SET, with no work on the page.)
// Import: import { PictureLightbox, lightboxOpener, type LightboxPicture } from "dsp-shared/PictureLightbox";
//
// It is PictureModal (the one viewer: as large as the screen allows, never cropped, a click, the cross or Escape closes it, the same guard and the same shield against screenshots) for a page that knows only the picture's address:
//   const pic = { src, alt, title, tag, credit };
//   <button {...lightboxOpener(pic)} onClick={() => setBig(true)}>…</button>            // the opener says what it opens, once
//   <PictureLightbox picture={big ? pic : null} onClose={() => setBig(false)} />
// THE SET (owner's rule, 2026-12-19: never ask for navigation buttons set by set): every opener marked with lightboxOpener() on the page belongs to ONE set, in the order they stand on the page (or to the set named by `group`: lightboxOpener(pic, "heads")).
// When a picture is opened, the viewer reads the set from the page, and shows a round left and a round right arrow beside the picture, "3 / 29" under it, and the keys ← → to walk through all of them in full screen, the same as the guide pictures
// (PictureModal's `series`). A page with one picture alone shows no arrows. Nothing else is needed on any page, in any app.
// I find a picture's own size by loading it once (the viewer needs its shape) and the next and the one before are loaded ahead, so a step is quick. The line under the picture says whose photograph it is and its size as it is (for example 606 × 438 px),
// so that nobody mistakes a small original for a poor display. A picture that fails to load opens in a 4 : 3 box, so the reader sees that it is broken, not nothing.

import * as React from "react";
import { PictureModal } from "./PictureModal";

export interface LightboxPicture {
  src: string;
  alt: string;
  /** the line above the picture (what it shows) */
  title: string;
  /** a small pill before the title, such as a date */
  tag?: string | null;
  /** the line under the picture (whose photograph it is) */
  credit?: string;
  /** the set it belongs to (default: every opener of the page is one set) */
  group?: string;
}

/** The set of every opener that names no group. */
export const LIGHTBOX_DEFAULT_GROUP = "all";

/** The shape used when a picture cannot be loaded. */
export const LIGHTBOX_FALLBACK_SIZE = { w: 4, h: 3 } as const;

/** The marks an opener (the button or link that shows the small picture) carries, so that the viewer can find the whole set on the page. Spread them on the opener: <button {...lightboxOpener(pic)}>. */
export function lightboxOpener(picture: LightboxPicture, group?: string): Record<string, string> {
  const g = group ?? picture.group ?? LIGHTBOX_DEFAULT_GROUP;
  return {
    "data-lightbox-group": g,
    "data-lightbox-src": picture.src,
    "data-lightbox-alt": picture.alt,
    "data-lightbox-title": picture.title,
    ...(picture.tag ? { "data-lightbox-tag": picture.tag } : {}),
    ...(picture.credit ? { "data-lightbox-credit": picture.credit } : {}),
  };
}

/** What the viewer needs from an element to read an opener (a real DOM element has all of it). */
export interface LightboxOpenerLike { getAttribute(name: string): string | null }
export interface LightboxRootLike { querySelectorAll(selector: string): ArrayLike<LightboxOpenerLike> }

/** Reads the set from the page: every opener of the group, in the order they stand in the page. An opener without an address is left out. */
export function readLightboxSet(root: LightboxRootLike, group: string = LIGHTBOX_DEFAULT_GROUP): LightboxPicture[] {
  const out: LightboxPicture[] = [];
  const seen = new Set<string>();
  const nodes = Array.from(root.querySelectorAll("[data-lightbox-src]"));
  for (const el of nodes) {
    if ((el.getAttribute("data-lightbox-group") ?? LIGHTBOX_DEFAULT_GROUP) !== group) continue;
    const src = el.getAttribute("data-lightbox-src");
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push({ src, alt: el.getAttribute("data-lightbox-alt") ?? "", title: el.getAttribute("data-lightbox-title") ?? "", tag: el.getAttribute("data-lightbox-tag"), credit: el.getAttribute("data-lightbox-credit") ?? undefined, group });
  }
  return out;
}

/** The set a picture is shown with, and where it stands in it: the page's set when the picture is in it, and the picture alone when it is not. */
export function lightboxSet(found: LightboxPicture[], picture: LightboxPicture): { items: LightboxPicture[]; index: number } {
  const index = found.findIndex((p) => p.src === picture.src);
  return index >= 0 ? { items: found, index } : { items: [picture], index: 0 };
}

/** The line under the picture: the credit, then the size as it is. Pure, so that it can be tested. */
export function lightboxCaption(credit: string | undefined, size: { w: number; h: number } | null, failed = false): string {
  const parts: string[] = [];
  if (credit) parts.push(credit);
  if (size && !failed) parts.push(`${size.w} × ${size.h} px`);
  return parts.join(" · ");
}

/** Loads the picture once to learn its own size. null until known; the fallback shape when it cannot be loaded. */
export function usePictureNaturalSize(src: string | null): { size: { w: number; h: number } | null; failed: boolean } {
  const [state, setState] = React.useState<{ src: string; size: { w: number; h: number }; failed: boolean } | null>(null);
  React.useEffect(() => {
    if (!src) return;
    let alive = true;
    const img = new Image();
    img.onload = () => { if (alive) setState({ src, size: { w: img.naturalWidth || 4, h: img.naturalHeight || 3 }, failed: false }); };
    img.onerror = () => { if (alive) setState({ src, size: { ...LIGHTBOX_FALLBACK_SIZE }, failed: true }); };
    img.src = src;
    return () => { alive = false; };
  }, [src]);
  const mine = state && state.src === src ? state : null;
  return { size: mine?.size ?? null, failed: mine?.failed ?? false };
}

export function PictureLightbox({ picture, onClose }: { picture: LightboxPicture | null; onClose: () => void }) {
  // The set is read from the page when a picture is opened; `at` is the picture shown now (the arrows change it).
  const [set, setSet] = React.useState<{ items: LightboxPicture[]; at: number }>({ items: [], at: 0 });
  const openedSrc = picture?.src ?? null;
  const group = picture?.group ?? LIGHTBOX_DEFAULT_GROUP;
  React.useEffect(() => {
    if (!picture) { setSet({ items: [], at: 0 }); return; }
    const { items, index } = lightboxSet(readLightboxSet(document, group), picture);
    setSet({ items, at: index });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedSrc, group]);
  const current = picture ? (set.items[set.at] ?? picture) : null;
  // The last picture stays in the viewer while it fades out, so that it does not go blank before its layer.
  const last = React.useRef<LightboxPicture | null>(null);
  if (current) last.current = current;
  const shown = current ?? last.current;
  const { size, failed } = usePictureNaturalSize(current?.src ?? null);
  // The viewer opens when the first picture's size is known and then stays open from step to step, keeping the old shape until the new picture's size arrives.
  const keep = React.useRef<{ w: number; h: number }>({ ...LIGHTBOX_FALLBACK_SIZE });
  const ready = React.useRef(false);
  if (size) { keep.current = size; ready.current = true; }
  if (!picture) ready.current = false;
  // The next and the one before are loaded ahead.
  React.useEffect(() => {
    for (const d of [-1, 1]) { const n = set.items[set.at + d]; if (n) new Image().src = n.src; }
  }, [set]);
  const count = set.items.length;
  const go = (d: number) => setSet((s) => ({ ...s, at: Math.min(s.items.length - 1, Math.max(0, s.at + d)) }));
  if (!shown) return null;
  return (
    <PictureModal
      open={!!picture && ready.current}
      onOpenChange={(o) => { if (!o) onClose(); }}
      width={keep.current.w}
      height={keep.current.h}
      title={<>{shown.tag && <span className="mr-2 inline-block rounded-full bg-rose-600 px-2 py-0.5 text-[0.6875rem] font-extrabold text-white">{shown.tag}</span>}{shown.title}</>}
      caption={lightboxCaption(shown.credit, size ?? keep.current, failed) || undefined}
      series={count > 1 ? { index: set.at, count, onPrev: () => go(-1), onNext: () => go(1) } : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={shown.src} src={shown.src} alt={shown.alt} data-lightbox-image className="h-full w-full object-contain" />
    </PictureModal>
  );
}
