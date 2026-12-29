"use client";

// dsp-shared/src/UploadPill.tsx
//
// THE ONE UPLOAD CONTROL OF THE THREE APPS, drawn from the upload animation of the video I was given (my request, 2026-12-28): a pill that says "Drop file to upload"; when a file is dragged over it, it turns green, says "Release to upload" and reaches up towards the file with a dashed outline; when the file is let go it swallows it as a small round tile, the tile travels along the pill as the file is sent (the percentage rides above it), the pill floods green, the cloud becomes a tick, and the pill closes up to "Uploaded" while a few bubbles rise.
// It is the box that takes a file: a click opens the file chooser, a drop takes the dropped files. The app gives it `onFiles(files, progress)`; while the promise it returns is pending the tile travels (the app may call progress(0..1) with the real figure; without it the tile creeps on the time curve), when it is fulfilled the pill finishes, when it fails the pill says why in red.
// The look is in uploadPillCss.ts (everything in one unit), the outline in uploadPillShape.ts, the motion in uploadPillMotion.ts, the numbers and sequences in uploadPillStage.ts.

import * as React from "react";
import { UPLOAD_PILL_CSS } from "./uploadPillCss";
import { createStage, type Stage } from "./uploadPillStage";
import { clamp01 } from "./uploadPillMotion";

export type UploadPhase = "idle" | "over" | "taking" | "failed" | "done";
export type { Stage } from "./uploadPillStage";

export interface UploadPillProps {
  /** The app's work with the dropped or chosen files; return a promise to let the tile travel until it is fulfilled. Throw an Error to say why it failed (its message is shown in the pill). */
  onFiles: (files: File[], progress: (fraction: number) => void) => void | Promise<unknown>;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  idleLabel?: string;
  overLabel?: string;
  /** The word after the tick when it is finished. */
  doneLabel?: string;
  /** How long "Uploaded" stays on after the last bubble has faded out, before the pill opens again (ms); 0 = it stays until the next file. */
  holdMs?: number;
  /** The tile always takes at least this long to cross (ms), so a very quick job still reads as one. */
  minSendMs?: number;
  id?: string;
  /** Where the pill stands in the room it is given: in the middle (default) or at the start. */
  align?: "center" | "start";
  /** "app" (default): the colours of the apps, light and dark. "video": the cream pill and thick white ring exactly as in the video (the replay of the video uses it). */
  look?: "app" | "video";
  className?: string;
  "aria-label"?: string;
  /** For tests and the comparison with the video: receives the stage that draws and moves the pill. */
  stageRef?: React.MutableRefObject<Stage | null>;
  /** For the replay of the video: the stage does not start its own timers, and what is passed as children is drawn over the pill in the same units. */
  manual?: boolean;
  /** For the replay of the video: the file name the pill shows while it carries a file. */
  sampleName?: string;
  children?: React.ReactNode;
}

/** A long file name is shortened HERE, in the text (the end of the base kept with its extension: "Screensho….png"), never by CSS `text-overflow: ellipsis`: the apps' shared truncation scroller turns every ellipsis-cut label under the pointer, and it would run the (hidden) name through the pill again and again (my bug report, 2026-12-29). */
export const NAME_MAX = 14;
export function fitName(name: string, max = NAME_MAX): string {
  if (name.length <= max) return name;
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 && name.length - dot <= 6 ? name.slice(dot) : "";
  return name.slice(0, Math.max(1, max - ext.length - 1)).trimEnd() + "…" + ext;
}

/** The room the two first lines ("Drop … here", "Release to …") have in the pill, in pill units (u): they start 59 u right of the middle and must stop 24 u short of the round end (the same gap they have after the icon's divider). A line the app gave that is longer is drawn smaller to fit, never up to the border (my request, 2026-12-29: "Drop holiday file here" touched the round end). */
export const LABEL_ROOM_U = 202;
export function labelFit(widthU: number): number {
  return widthU > LABEL_ROOM_U ? Math.max(0.5, LABEL_ROOM_U / widthU) : 1;
}

const kindOf = (f: File): string => (/\.pdf$/i.test(f.name) || f.type === "application/pdf" ? "PDF" : (f.name.split(".").pop() ?? "FILE").slice(0, 4).toUpperCase());

export default function UploadPill({ onFiles, accept, multiple, disabled, idleLabel = "Drop file to upload", overLabel = "Release to upload", doneLabel = "Uploaded", holdMs = 700, minSendMs = 1200, id, align = "center", look = "app", className, "aria-label": ariaLabel, stageRef, manual, sampleName, children }: UploadPillProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const input = React.useRef<HTMLInputElement>(null);
  const zone = React.useRef<HTMLDivElement>(null);
  const svg = React.useRef<SVGSVGElement>(null);
  const pill = React.useRef<HTMLButtonElement>(null);
  const stage = React.useRef<Stage | null>(null);
  const [phase, setPhase] = React.useState<UploadPhase>("idle");
  const [status, setStatus] = React.useState("");
  const [shown, setShown] = React.useState({ name: sampleName ?? "", kind: "PDF" });
  const resetTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const busy = React.useRef(false);
  const phaseNow = React.useRef<UploadPhase>("idle");
  phaseNow.current = phase;
  // the last result ("Uploaded", or the red reason) is still on show when the next file comes: the pill goes plain at once, never half-way between two states
  const clearResult = () => {
    if (phaseNow.current !== "done" && phaseNow.current !== "failed") return;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    stage.current?.settle();
    phaseNow.current = "idle";
    setStatus("");
  };

  React.useEffect(() => {
    if (!zone.current || !svg.current) return;
    const calm = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const s = createStage({ zone: zone.current, svg: svg.current, uid }, { calm, manual });
    stage.current = s;
    if (stageRef) stageRef.current = s;
    s.draw();
    return () => { s.stop(); stage.current = null; if (stageRef) stageRef.current = null; if (resetTimer.current) clearTimeout(resetTimer.current); };
  }, [uid, stageRef, manual]);

  // the two first lines are made to fit the pill (labelFit): measured at their natural size, in pill units, once the page's fonts are in, and again when the words change
  React.useLayoutEffect(() => {
    const b = pill.current;
    if (!b) return;
    const fit = () => {
      const u = b.getBoundingClientRect().width / 334;
      if (!(u > 0)) return;
      b.querySelectorAll<HTMLElement>(".dup-t[data-k='hint']").forEach((el) => {
        const width = () => el.getBoundingClientRect().width / u;
        el.style.setProperty("--dup-fit", "1");
        let f = labelFit(width());
        el.style.setProperty("--dup-fit", String(f));
        // the glyphs do not shrink exactly in step with the size: one correction from what is really drawn
        const now = width();
        if (now > LABEL_ROOM_U) { f = Math.max(0.5, f * (LABEL_ROOM_U / now)); el.style.setProperty("--dup-fit", String(f)); }
      });
    };
    fit();
    let live = true;
    void document.fonts?.ready.then(() => { if (live) fit(); });
    return () => { live = false; };
  }, [idleLabel, overLabel]);

  const latest = React.useRef({ onFiles, minSendMs, holdMs, doneLabel });
  latest.current = { onFiles, minSendMs, holdMs, doneLabel };

  const take = (files: File[], at?: { x: number; y: number }) => {
    const s = stage.current;
    if (!s || !files.length || disabled || busy.current) return;
    busy.current = true;
    clearResult();
    if (resetTimer.current) clearTimeout(resetTimer.current);
    const picked = multiple ? files : files.slice(0, 1);
    const name = picked.length > 1 ? `${picked.length} files` : fitName(picked[0].name);
    setShown({ name, kind: picked.length > 1 ? "FILES" : kindOf(picked[0]) });
    setPhase("taking");
    setStatus(`Uploading ${name}`);
    s.drop(at ?? null);
    s.begin();
    const progress = (f: number) => s.report(clamp01(f));
    Promise.resolve()
      .then(() => latest.current.onFiles(picked, progress))
      .then(
        () => {
          const finishesIn = s.complete(latest.current.minSendMs);
          setStatus(`${name}: ${latest.current.doneLabel}`);
          setPhase("done");
          busy.current = false;
          if (latest.current.holdMs > 0) resetTimer.current = setTimeout(() => { s.reset(); setPhase("idle"); setStatus(""); }, finishesIn + latest.current.holdMs);
        },
        (e: unknown) => {
          const msg = e instanceof Error && e.message ? e.message : "Could not upload";
          setShown({ name: msg, kind: "!" });
          s.fail();
          setPhase("failed");
          setStatus(msg);
          busy.current = false;
        },
      );
  };

  const zoneBox = () => zone.current?.getBoundingClientRect();
  const unit = (r: DOMRect) => r.width / 334;
  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  const onOver = (e: React.DragEvent) => {
    if (disabled || busy.current || !hasFiles(e)) return;
    e.preventDefault();
    clearResult();
    const r = zoneBox();
    if (r && stage.current) { stage.current.over((e.clientX - (r.left + r.width / 2)) / unit(r)); }
    setPhase((p) => (p === "over" ? p : "over"));
  };
  const onLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    if (!busy.current) { stage.current?.leave(); setPhase((p) => (p === "over" ? "idle" : p)); }
  };
  const onDrop = (e: React.DragEvent) => {
    if (disabled || busy.current) return;
    e.preventDefault();
    const r = zoneBox();
    const files = Array.from(e.dataTransfer.files);
    take(files, r ? { x: (e.clientX - (r.left + r.width / 2)) / unit(r), y: (e.clientY - (r.top + r.height / 2)) / unit(r) } : undefined);
  };

  const cloud = "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242";
  const arrow = "M12 13v8 M8 17l4-4 4 4";
  const tx = (k: string) => `${uid}-${k}`;
  return (
    <div ref={zone} className={className ? `dup-zone ${className}` : "dup-zone"} onDragOver={onOver} onDragEnter={onOver} onDragLeave={onLeave} onDrop={onDrop} data-phase={phase} data-align={align} data-look={look}>
      <style href="dsp-upload-pill" precedence="default">{UPLOAD_PILL_CSS}</style>
      <button
        type="button"
        id={id}
        ref={pill}
        className="dup"
        disabled={disabled}
        aria-label={ariaLabel ?? (phase === "taking" ? `Uploading ${shown.name}` : `${idleLabel}. Press to choose a file.`)}
        aria-busy={phase === "taking"}
        onClick={() => { if (phase !== "taking") { stage.current?.reset(); setPhase("idle"); input.current?.click(); } }}
      >
        <svg ref={svg} className="dup-svg" viewBox="-200 -150 400 260" aria-hidden="true" focusable="false">
          <defs>
            <filter id={tx("pg")} x="-50%" y="-50%" width="200%" height="200%"><feDropShadow data-id={tx("pgshadow")} dx="0" dy="6" stdDeviation="6" floodColor="#3c2828" floodOpacity="0" /></filter>
            <clipPath id={tx("ins")}><path data-id={tx("inset")} d="" /></clipPath>
            <linearGradient id={tx("wg")} gradientUnits="userSpaceOnUse" x1="0" x2="14" y1="0" y2="0" data-id={tx("wgrad")}><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity="1" /></linearGradient>
            <linearGradient id={tx("wi")} gradientUnits="userSpaceOnUse" x1="0" x2="14" y1="0" y2="0" data-id={tx("wigrad")}><stop offset="0" stopColor="#fff" stopOpacity="1" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
            <radialGradient id={tx("bf")} cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="var(--dup-bubble-hi)" /><stop offset="1" stopColor="var(--dup-bubble-lo)" /></radialGradient>
            <mask id={tx("mg")} maskUnits="userSpaceOnUse" x="-300" y="-200" width="600" height="400"><rect x="-300" y="-200" width="600" height="400" fill={`url(#${tx("wg")})`} /></mask>
            <mask id={tx("mi")} maskUnits="userSpaceOnUse" x="-300" y="-200" width="600" height="400"><rect x="-300" y="-200" width="600" height="400" fill={`url(#${tx("wi")})`} /></mask>
          </defs>
          <path className="dup-ringpath" data-id={tx("ring")} d="" />
          <g clipPath={`url(#${tx("ins")})`}>
            <rect className="dup-fill" data-id={tx("merged")} x="-300" y="-100" width="600" height="200" />
            <rect className="dup-fill" data-id={tx("cl")} x="-300" y="-100" width="213.5" height="200" rx="10" />
            <rect className="dup-fill" data-id={tx("cr")} x="-80.5" y="-100" width="380.5" height="200" rx="10" />
            <path className="dup-gapflare" data-id={tx("flare")} d="" />
            <rect data-id={tx("green")} x="-300" y="-100" width="600" height="200" fill="var(--dup-green)" mask={`url(#${tx("mg")})`} />
          </g>
          <path className="dup-dashes" data-id={tx("dash")} d="" />
          <g data-id={tx("iconsdark")} mask={`url(#${tx("mi")})`}>
            <g data-id={tx("cloudL")} stroke="var(--dup-ink)" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d={cloud} transform="translate(-12 -12)" />
              <path d={arrow} transform="translate(-12 -12)" />
            </g>
          </g>
          <g data-id={tx("file")} filter={`url(#${tx("pg")})`}>
            <path d="M-29.5 -43.5H14.5V-28H33V41.5a2 2 0 0 1 -2 2H-31a2 2 0 0 1 -2 -2V-40a3.5 3.5 0 0 1 3.5 -3.5Z" fill="var(--dup-page)" />
            <path d="M14.5 -43.5H33V-28H17.5a3 3 0 0 1 -3 -3Z" fill="var(--dup-page-line)" opacity=".26" />
            <g stroke="var(--dup-page-line)" strokeWidth="3.8" strokeLinecap="round"><path d="M-21 -26.6h31M-21 -17.4h40M-21 -7.7h23" /></g>
            <rect x="-19.2" y="17.7" width="29.8" height="16.8" rx="3.6" data-id={tx("badge")} />
            <text x="-4.3" y="29.3" textAnchor="middle" fontSize="8.6" fontWeight="700" fill="var(--dup-badge-on)" style={{ fontFamily: "inherit" }}>{shown.kind}</text>
          </g>
          <g mask={`url(#${tx("mg")})`}>
            <g data-id={tx("glyph")} fill="none" stroke="var(--dup-on-green)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <g data-id={tx("glyphcloud")}>
                <path d={cloud} transform="translate(-12 -12)" />
                <path data-id={tx("glypharrow")} d={arrow} transform="translate(-12 -12)" />
              </g>
              <path data-id={tx("tick")} d="M-10 1l7 7 13-15" />
            </g>
          </g>
          <g data-id={tx("bubbles")}>
            {[0, 1, 2].map((i) => (
              <circle key={i} data-id={tx(`bub${i}`)} r="1" fill={`url(#${tx("bf")})`} stroke="var(--dup-bubble-edge)" strokeWidth="0.17" opacity="0" />
            ))}
          </g>
        </svg>
        <span className="dup-t" data-k="hint" data-id={tx("a")} aria-hidden="true">{idleLabel}</span>
        <span className="dup-t" data-k="hint" data-id={tx("b")} aria-hidden="true">{overLabel}</span>
        <span className="dup-t" data-k="name" data-id={tx("n")} aria-hidden="true">{shown.name}</span>
        <span className="dup-t" data-k="done" data-id={tx("d")} aria-hidden="true">{doneLabel}</span>
        <span className="dup-pct" data-id={tx("p")} aria-hidden="true">0%</span>
        <span className="dup-focus" aria-hidden="true" />
      </button>
      <input ref={input} type="file" hidden tabIndex={-1} accept={accept} multiple={multiple} disabled={disabled} onChange={(e) => { take(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      {children ? <svg className="dup-over" viewBox="-200 -150 400 260" aria-hidden="true" focusable="false">{children}</svg> : null}
      <span className="dup-live" role="status" aria-live="polite">{status}</span>
    </div>
  );
}
