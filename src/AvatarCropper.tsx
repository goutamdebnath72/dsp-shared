"use client";

// src/AvatarCropper.tsx   (dsp-shared: the ONE "place your picture in the round window" screen of every app)
//
// Opens when a person has chosen a picture file. It shows the picture under a round window (the part outside the window is dimmed): drag the picture to place it, zoom with the slider, the mouse wheel,
// the arrow keys (move) or + and - (zoom); "Save picture" cuts exactly what is inside the window. The arithmetic is avatarCrop.ts (tested alone), the cut and the keeping are avatarPicture.ts.
// Props: file (the chosen picture), onSave(dataUrl) with the finished small picture, onCancel(). Import: import AvatarCropper from "dsp-shared/AvatarCropper";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "./Button";
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogRoot, DialogTitle } from "./Dialog";
import { CROP_KEY_MOVE, CROP_START, CROP_WHEEL_ZOOM, CROP_ZOOM_MAX, CROP_ZOOM_MIN, CROP_ZOOM_STEP, clampCrop, moveBy, shownSize, sourceSquare, zoomTo, type CropState } from "./avatarCrop";
import { AvatarError, renderAvatar } from "./avatarPicture";

/** Look of the screen: change here, every app follows. */
export const CROPPER_WIDTH = "w-[min(26rem,calc(100vw-2rem))]";
/** The dimmed picture area is a square; the round window takes this share of its side. */
const WINDOW_SHARE = 0.78;
const WINDOW_INSET = `${((1 - WINDOW_SHARE) / 2) * 100}%`;
const AREA = "relative mx-auto aspect-square w-full max-w-[20rem] cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-primary-500 active:cursor-grabbing";
const WINDOW_RING = "pointer-events-none absolute rounded-full ring-2 ring-white shadow-[0_0_0_100vmax_rgb(0_0_0/0.6)]";
const ZOOM_BUTTON = "press grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-ink-soft transition hover:bg-primary-500/10 hover:text-ink";

export default function AvatarCropper({ file, onSave, onCancel }: { file: File; onSave: (dataUrl: string) => void | Promise<void>; onCancel: () => void }) {
  const [url, setUrl] = React.useState<string | null>(null);
  const [natural, setNatural] = React.useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = React.useState<CropState>(CROP_START);
  const [problem, setProblem] = React.useState<string | null>(null);
  /** True while the finished picture is on its way to the server: the buttons wait, so it is not sent twice. */
  const [saving, setSaving] = React.useState(false);
  const image = React.useRef<HTMLImageElement>(null);
  const area = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ x: number; y: number } | null>(null);

  React.useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const w = natural?.w ?? 1;
  const h = natural?.h ?? 1;
  const windowPx = () => (area.current?.getBoundingClientRect().width ?? 1) * WINDOW_SHARE;

  // the wheel zooms; it must not also scroll the page, which a plain React handler cannot prevent
  React.useEffect(() => {
    const el = area.current;
    if (!el || !natural) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setCrop((s) => zoomTo(natural.w, natural.h, s, s.zoom - e.deltaY * CROP_WHEEL_ZOOM));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [natural]);

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !natural) return;
    const dx = (e.clientX - drag.current.x) / windowPx();
    const dy = (e.clientY - drag.current.y) / windowPx();
    drag.current = { x: e.clientX, y: e.clientY };
    setCrop((s) => moveBy(natural.w, natural.h, s, dx, dy));
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!natural) return;
    const step = { ArrowLeft: [-CROP_KEY_MOVE, 0], ArrowRight: [CROP_KEY_MOVE, 0], ArrowUp: [0, -CROP_KEY_MOVE], ArrowDown: [0, CROP_KEY_MOVE] }[e.key];
    if (step) {
      e.preventDefault();
      setCrop((s) => moveBy(natural.w, natural.h, s, step[0], step[1]));
    } else if (e.key === "+" || e.key === "=") setCrop((s) => zoomTo(natural.w, natural.h, s, s.zoom + 0.1));
    else if (e.key === "-") setCrop((s) => zoomTo(natural.w, natural.h, s, s.zoom - 0.1));
  };

  /** Cuts the picture and hands it to onSave; when that fails (or refuses) the message shows here and the window stays open to try again. */
  async function save() {
    if (!image.current || !natural || saving) return;
    setProblem(null);
    setSaving(true);
    try {
      await onSave(renderAvatar(image.current, sourceSquare(natural.w, natural.h, clampCrop(natural.w, natural.h, crop))));
    } catch (err) {
      setProblem(err instanceof AvatarError ? err.message : "The picture could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const size = shownSize(w, h, crop.zoom);
  const setZoom = (z: number) => natural && setCrop((s) => zoomTo(natural.w, natural.h, s, z));

  return (
    <DialogRoot open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className={CROPPER_WIDTH}>
        <DialogHeader>
          <DialogTitle className="text-xl">Choose your picture</DialogTitle>
          <DialogDescription>Drag the picture to place it in the circle. Zoom with the slider or the mouse wheel.</DialogDescription>
        </DialogHeader>

        <div ref={area} className={AREA} tabIndex={0} role="group" aria-label="Picture position: drag, or use the arrow keys; plus and minus zoom" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}>
          {/* the frame is the round window; the picture is laid in it by percentages of the window, so it is right at any size */}
          <div className="absolute" style={{ inset: WINDOW_INSET }}>
            {url && (
              // eslint-disable-next-line @next/next/no-img-element -- a local object URL of the chosen file
              <img
                ref={image}
                src={url}
                alt=""
                draggable={false}
                onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                onError={() => setProblem("That picture could not be opened. Please try another one.")}
                className="pointer-events-none absolute max-w-none"
                style={{ width: `${size.w * 100}%`, height: `${size.h * 100}%`, left: `${(0.5 + crop.cx) * 100}%`, top: `${(0.5 + crop.cy) * 100}%`, transform: "translate(-50%, -50%)", opacity: natural ? 1 : 0 }}
              />
            )}
          </div>
          <div className={WINDOW_RING} style={{ inset: WINDOW_INSET }} />
        </div>

        <div className="mx-auto mt-4 flex w-full max-w-[20rem] items-center gap-2">
          <button type="button" className={ZOOM_BUTTON} aria-label="Zoom out" onClick={() => setZoom(crop.zoom - 0.25)}>
            <Minus className="size-4" />
          </button>
          <input type="range" min={CROP_ZOOM_MIN} max={CROP_ZOOM_MAX} step={CROP_ZOOM_STEP} value={crop.zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" className="h-2 w-full cursor-pointer accent-primary-600" />
          <button type="button" className={ZOOM_BUTTON} aria-label="Zoom in" onClick={() => setZoom(crop.zoom + 0.25)}>
            <Plus className="size-4" />
          </button>
        </div>

        {problem && (
          <p role="alert" className="mt-3 text-center text-sm font-medium text-red-600 dark:text-red-300">
            {problem}
          </p>
        )}

        <DialogFooter className="justify-center">
          <Button variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!natural || saving}>
            {saving ? "Saving…" : "Save picture"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
