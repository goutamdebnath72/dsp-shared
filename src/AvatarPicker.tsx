"use client";

// src/AvatarPicker.tsx   (dsp-shared)
//
// Everything about CHOOSING a picture, with no look of its own: the person's stored picture, the Mac/Windows file chooser, the round placement window (AvatarCropper), saving to the server, and the notice when something fails.
// The app draws the button around it, so the same piece serves the pill of IMS and ESS (AccountMenu) and the plain initials circle of the intranet:
//
//   <AvatarPicker endpoint={AVATAR_ENDPOINT}>
//     {({ src, choose, remove }) => <button onClick={choose}>{src ? <img src={src} /> : "GD"}</button>}
//   </AvatarPicker>
//
// `owner`: the ticket number, so the picture is remembered in this browser (for that person only) and shows at once on the next page.
// `endpoint` null: no picture is kept or changed here (a read-only view); `src` stays null and choose() does nothing.
// Used by AccountMenu and by the intranet's top bar. Import: import AvatarPicker from "dsp-shared/AvatarPicker";

import * as React from "react";
import { AVATAR_ACCEPT, AVATAR_ENDPOINT, AvatarError, checkAvatarFile, useAvatarPicture } from "./avatarPicture";

// The placement window (with the dialog code it needs) is fetched only when somebody has chosen a file, so a page that merely shows the avatar does not carry it.
const AvatarCropper = React.lazy(() => import("./AvatarCropper"));

/** Look of the short message that comes up when a picture cannot be used. */
export const AVATAR_NOTICE =
  "fixed right-4 top-24 z-50 max-w-xs rounded-2xl border border-line bg-card-solid px-4 py-3 text-sm font-medium text-ink shadow-[0_1.5rem_3rem_-1rem_rgb(0_0_0/0.35)]";
const NOTICE_MS = 4000;

export interface AvatarPickerState {
  /** The stored picture (an address for <img>), or null: show the app's own default (initials, human icon). */
  src: string | null;
  /** Opens the file chooser; the round placement window follows. */
  choose: () => void;
  /** Removes the stored picture (a notice tells the person if that fails). */
  remove: () => void;
}

export default function AvatarPicker({
  endpoint = AVATAR_ENDPOINT,
  owner,
  children,
}: {
  endpoint?: string | null;
  /** The signed-in ticket number: lets the browser remember the picture, so the next page shows it at once (see useAvatarPicture). */
  owner?: string | null;
  children: (state: AvatarPickerState) => React.ReactNode;
}) {
  const picture = useAvatarPicture(endpoint, owner);
  const fileInput = React.useRef<HTMLInputElement>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  /** The file just chosen, while the person places it in the round window. */
  const [pending, setPending] = React.useState<File | null>(null);

  React.useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);

  const say = (err: unknown) => setNotice(err instanceof AvatarError ? err.message : "The picture could not be changed.");

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // choosing the same file again must still fire
    if (!file) return;
    try {
      checkAvatarFile(file);
      setPending(file);
    } catch (err) {
      say(err);
    }
  }

  /** Saves to the server; a failure is thrown on, so the placement window shows it and stays open for another try. */
  async function onCropped(dataUrl: string) {
    await picture.save(dataUrl);
    setPending(null);
  }

  const state: AvatarPickerState = {
    src: picture.src,
    choose: () => {
      if (endpoint) fileInput.current?.click();
    },
    remove: () => void picture.remove().catch(say),
  };

  return (
    <>
      {children(state)}
      {/* Outside whatever the app draws: a menu closes (and unmounts) as soon as an item such as "Remove picture" is chosen. */}
      <input ref={fileInput} type="file" accept={AVATAR_ACCEPT} className="hidden" onChange={onPick} tabIndex={-1} aria-hidden />
      {pending && (
        <React.Suspense fallback={null}>
          <AvatarCropper file={pending} onSave={onCropped} onCancel={() => setPending(null)} />
        </React.Suspense>
      )}
      {notice && (
        <p role="alert" className={AVATAR_NOTICE}>
          {notice}
        </p>
      )}
    </>
  );
}
