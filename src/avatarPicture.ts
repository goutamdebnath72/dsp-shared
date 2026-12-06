// src/avatarPicture.ts   (dsp-shared)
//
// The user's own picture for the round avatar, CLIENT side: check the file, cut the chosen square out of it, send it, read it back.
// Which part to cut is chosen on screen by AvatarCropper (arithmetic in avatarCrop.ts); this module does the cut and the keeping.
// ONE picture per person for all three apps: it is kept on the server (the row `ess.profile_photo`, through profilePictureRoute.ts), so a picture set in one app shows in the others.
// Every app serves it at the same address, AVATAR_ENDPOINT (ESS keeps its older address, which it passes in).
// The picture is also remembered in this browser (with whose it is), so the next page, tab or sign-in shows it AT ONCE and the server's answer only confirms or replaces it.
// Used by AvatarPicker (and through it by AccountMenu). Import: import { useAvatarPicture } from "dsp-shared/avatarPicture";

import * as React from "react";

/** The stored picture is a square of this many pixels: sharp in the 2rem avatar on dense screens and in ESS's large profile card, and about 30-50 KB (the table allows 200 KB). */
export const AVATAR_PX = 384;
export const AVATAR_JPEG_QUALITY = 0.85;
/** Pictures bigger than this are refused before any work is done. */
export const AVATAR_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const AVATAR_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
/** Where each app serves the signed-in person's picture (GET, POST and DELETE). */
export const AVATAR_ENDPOINT = "/api/avatar";
/** A picture changed in another app or tab shows when this window is looked at again, at most this often. */
const REFRESH_MIN_MS = 30_000;

export type AvatarProblem = "not-image" | "too-big" | "unreadable" | "cannot-save";
export const AVATAR_PROBLEM_TEXT: Record<AvatarProblem, string> = {
  "not-image": "Please choose a picture file (PNG, JPEG, WebP or GIF).",
  "too-big": "That picture is too large. Please choose one under 10 MB.",
  unreadable: "That picture could not be opened. Please try another one.",
  "cannot-save": "The picture could not be saved just now. Please try again.",
};

export class AvatarError extends Error {
  constructor(readonly problem: AvatarProblem, message?: string) {
    super(message ?? AVATAR_PROBLEM_TEXT[problem]);
  }
}

/** Refuses a file that cannot be a picture, before any work is done. */
export function checkAvatarFile(file: File): void {
  if (!file.type.startsWith("image/")) throw new AvatarError("not-image");
  if (file.size > AVATAR_MAX_FILE_BYTES) throw new AvatarError("too-big");
}

/** Cuts the chosen square of the picture and shrinks it to AVATAR_PX. Gives a small JPEG data URL. (Which square is decided by avatarCrop.ts.) */
export function renderAvatar(image: HTMLImageElement, square: { sx: number; sy: number; side: number }): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = AVATAR_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AvatarError("unreadable");
  ctx.fillStyle = "#fff"; // a see-through picture sits on white, as JPEG has no see-through
  ctx.fillRect(0, 0, AVATAR_PX, AVATAR_PX);
  ctx.drawImage(image, square.sx, square.sy, square.side, square.side, 0, 0, AVATAR_PX, AVATAR_PX);
  return canvas.toDataURL("image/jpeg", AVATAR_JPEG_QUALITY);
}

// What this browser tab knows, per address: the picture as a local blob address, or null for "none". One fetch is shared by every avatar on the page.
interface Known {
  src: string | null;
  at: number;
  inflight: Promise<void> | null;
}
const known = new Map<string, Known>();

// What this browser remembers between pages: { owner, data } under one key per address. `owner` (the ticket number) keeps one person's picture from ever being shown to the next person who signs in on the same browser.
const REMEMBER_KEY = (endpoint: string) => `dsp.avatar:${endpoint}`;
/** Pictures of at most this many characters (as a data URL) are remembered; the stored picture is about 30-50 KB. */
const REMEMBER_MAX_CHARS = 300_000;
const seeded = new Map<string, string>(); // endpoint -> owner it was seeded for

function remembered(endpoint: string, owner: string): string | null {
  try {
    const kept = JSON.parse(localStorage.getItem(REMEMBER_KEY(endpoint)) ?? "null") as { owner?: string; data?: string } | null;
    return kept && kept.owner === owner && typeof kept.data === "string" ? kept.data : null;
  } catch {
    return null;
  }
}

function remember(endpoint: string, owner: string | undefined, blob: Blob | null) {
  if (!owner) return;
  try {
    if (!blob) return void localStorage.removeItem(REMEMBER_KEY(endpoint));
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result);
      if (data.length <= REMEMBER_MAX_CHARS) localStorage.setItem(REMEMBER_KEY(endpoint), JSON.stringify({ owner, data }));
    };
    reader.readAsDataURL(blob);
  } catch {
    /* a full or blocked store only means the next page asks the server first */
  }
}

/** Puts what this browser remembers into `known` before the first look (once per address and person), so the first paint already has the picture. Another person's memory is not used. */
function seed(endpoint: string, owner: string | undefined) {
  if (typeof window === "undefined" || !owner || seeded.get(endpoint) === owner) return;
  seeded.set(endpoint, owner);
  const data = remembered(endpoint, owner);
  if (data && !known.get(endpoint)?.src) known.set(endpoint, { src: URL.createObjectURL(dataUrlToBlob(data)), at: 0, inflight: null });
}
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function setSrc(endpoint: string, blob: Blob | null, owner?: string) {
  const old = known.get(endpoint)?.src;
  if (old) URL.revokeObjectURL(old);
  known.set(endpoint, { src: blob ? URL.createObjectURL(blob) : null, at: Date.now(), inflight: null });
  remember(endpoint, owner, blob);
  tell();
}

/** Asks the server for the picture (once at a time per address). A broken connection keeps what is already shown. */
function load(endpoint: string, owner?: string): Promise<void> {
  const k = known.get(endpoint);
  if (k?.inflight) return k.inflight;
  const keep = () => known.set(endpoint, { src: known.get(endpoint)?.src ?? null, at: Date.now(), inflight: null });
  const run = (async () => {
    try {
      const res = await fetch(endpoint, { cache: "no-store", credentials: "same-origin" });
      if (res.ok) setSrc(endpoint, await res.blob(), owner);
      else if (res.status === 404 || res.status === 401) setSrc(endpoint, null, owner);
      else keep();
    } catch {
      keep();
    }
  })();
  known.set(endpoint, { src: k?.src ?? null, at: k?.at ?? 0, inflight: run });
  return run;
}

/** The bytes of a data URL as a Blob (no fetch: a strict Content-Security-Policy may not allow data: in connect-src). */
function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body = ""] = dataUrl.split(",");
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: /^data:([^;]+)/.exec(head)?.[1] ?? "image/jpeg" });
}

async function failure(res: Response): Promise<AvatarError> {
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return new AvatarError("cannot-save", typeof body?.error === "string" ? body.error : undefined);
}

/**
 * The person's picture (a local address for <img>) or null, from the server. `endpoint` null means "no picture here" (an app that must not show one, e.g. a read-only view).
 * `owner` (the signed-in ticket number) lets the browser remember the picture between pages, so it shows at once; without it the picture is simply asked for each time.
 * save() takes the finished picture from renderAvatar and resolves when the server has it; remove() likewise. Both throw an AvatarError with text for the person.
 */
export function useAvatarPicture(endpoint: string | null | undefined = AVATAR_ENDPOINT, owner?: string | null) {
  const who = owner ? String(owner).trim() || undefined : undefined;
  if (endpoint) seed(endpoint, who);
  const src = React.useSyncExternalStore(
    subscribe,
    () => (endpoint ? known.get(endpoint)?.src ?? null : null),
    () => null,
  );

  React.useEffect(() => {
    if (!endpoint) return;
    void load(endpoint, who);
    const again = () => {
      if (document.visibilityState === "visible" && Date.now() - (known.get(endpoint)?.at ?? 0) > REFRESH_MIN_MS) void load(endpoint, who);
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("focus", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
    };
  }, [endpoint, who]);

  const save = React.useCallback(
    async (dataUrl: string) => {
      if (!endpoint) throw new AvatarError("cannot-save");
      const blob = dataUrlToBlob(dataUrl);
      const form = new FormData();
      form.append("file", blob, "picture.jpg");
      const res = await fetch(endpoint, { method: "POST", body: form, credentials: "same-origin" }).catch(() => null);
      if (!res) throw new AvatarError("cannot-save");
      if (!res.ok) throw await failure(res);
      setSrc(endpoint, blob, who);
    },
    [endpoint, who],
  );

  const remove = React.useCallback(async () => {
    if (!endpoint) return;
    const res = await fetch(endpoint, { method: "DELETE", credentials: "same-origin" }).catch(() => null);
    if (!res) throw new AvatarError("cannot-save");
    if (!res.ok) throw await failure(res);
    setSrc(endpoint, null, who);
  }, [endpoint, who]);

  /** False until the server has answered once in this tab (a page that already knows from the server whether there is a picture can show that meanwhile). */
  const ready = React.useSyncExternalStore(
    subscribe,
    () => (endpoint ? (known.get(endpoint)?.at ?? 0) > 0 : true),
    () => false,
  );

  return { src, ready, save, remove };
}
