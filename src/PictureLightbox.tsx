"use client";

// src/PictureLightbox.tsx   (dsp-shared: ONE PICTURE, OPENED FROM A CARD, in the same viewer as every other enlarged picture of every app.)
// Import: import { PictureLightbox, type LightboxPicture } from "dsp-shared/PictureLightbox";
//
// It is PictureModal (the one viewer: as large as the screen allows, never cropped, a click, the cross or Escape closes it, the same guard and the same shield against screenshots) for a page that knows only the picture's address:
//   <PictureLightbox picture={big ? { src, alt, title, tag, credit } : null} onClose={() => setBig(false)} />
// I find the picture's own size by loading it once (the viewer needs its shape), and open the viewer when the size is known. The line under the picture says whose photograph it is and its size as it is (for example 606 × 438 px), so that nobody
// mistakes a small original for a poor display. A picture that fails to load opens in a 4 : 3 box, so the reader sees that it is broken, not nothing.
// For several pictures that belong together (a guide's steps) use PictureModal with usePictureSeries instead: the arrows and the ← → keys are there.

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
}

/** The shape used when a picture cannot be loaded. */
export const LIGHTBOX_FALLBACK_SIZE = { w: 4, h: 3 } as const;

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
  // The last picture stays in the viewer while it fades out, so that it does not go blank before its layer.
  const last = React.useRef<LightboxPicture | null>(null);
  if (picture) last.current = picture;
  const shown = picture ?? last.current;
  const { size, failed } = usePictureNaturalSize(picture?.src ?? null);
  const keep = React.useRef<{ w: number; h: number }>({ ...LIGHTBOX_FALLBACK_SIZE });
  if (size) keep.current = size;
  if (!shown) return null;
  return (
    <PictureModal
      open={!!picture && !!size}
      onOpenChange={(o) => { if (!o) onClose(); }}
      width={keep.current.w}
      height={keep.current.h}
      title={<>{shown.tag && <span className="mr-2 inline-block rounded-full bg-rose-600 px-2 py-0.5 text-[0.6875rem] font-extrabold text-white">{shown.tag}</span>}{shown.title}</>}
      caption={lightboxCaption(shown.credit, keep.current, failed) || undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shown.src} alt={shown.alt} data-lightbox-image className="h-full w-full object-contain" />
    </PictureModal>
  );
}
