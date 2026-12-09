"use client";

// src/AccountMenu.tsx   (dsp-shared: the ONE account button + menu of every app)
//
// The signed-in person's button in the top bar and the menu it opens. The button is one pill made of two buttons:
//   [ picture ]  presses to CHOOSE a picture (the human-shaped icon is what everybody starts with);
//   [ Welcome, name, arrow ]  opens the menu (its name text is hidden on a phone, so the button carries an aria-label for screen readers): name and ticket, "Remove picture" (only when there is one; choosing is the round picture itself), the app's own items (`children`), Sign out.
// The pill and the menu set their own font (font-sans, Poppins in every app): IMS's page text is Roboto (its component library), and without this the name looked narrower there than in ESS.
// The pill is at least 15 rem wide from the sm width up and grows to fit the name (up to 26 rem, or 45% of the screen on a small one), so a name is never drawn outside it; only beyond that is it cut with "…". It sits at the right end of the bar, so it ends in the same place in every app whatever the name or the font.
// What is the same in every app lives here; what differs (spell check in IMS, other items elsewhere) comes in as `children`.
// Choosing, placing (AvatarCropper) and saving the picture is AvatarPicker's job; the picture is ONE per person for all three apps, kept on the server (avatarPicture.ts), and drawn by UserAvatar. Import: import AccountMenu from "dsp-shared/AccountMenu";

import * as React from "react";
import { ChevronDown, ImageOff, LogOut } from "lucide-react";
import { AVATAR_ENDPOINT } from "./avatarPicture";
import AvatarPicker from "./AvatarPicker";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./DropdownMenu";
import UserAvatar from "./UserAvatar";

/** Look of the pill, of the picture button and of the menu: change here, every app follows. */
export const ACCOUNT_PILL =
  "press flex h-11 items-center rounded-2xl font-sans border border-sky-500/25 bg-white/85 pl-1.5 text-left shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_0.35rem_1rem_-0.4rem_rgb(3_105_161/0.18)] backdrop-blur-md transition hover:border-primary-500/50 hover:bg-white sm:w-auto sm:min-w-[15rem] sm:max-w-[min(26rem,45vw)] sm:pl-2 dark:border-sky-400/25 dark:bg-gradient-to-r dark:from-sky-950/75 dark:to-[#0b1f33]/90 dark:shadow-[0_1px_0_rgb(255_255_255/0.1)_inset,0_0.5rem_1.25rem_-0.4rem_rgb(0_0_0/0.55)] dark:hover:border-sky-400/55";
export const ACCOUNT_PICTURE_BUTTON = "shrink-0 cursor-pointer rounded-full transition hover:ring-2 hover:ring-primary-500/50 focus-visible:outline-2 focus-visible:outline-primary-500";
export const ACCOUNT_NAME_BUTTON = "flex h-full min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-r-2xl pl-3 pr-3.5 focus-visible:outline-2 focus-visible:outline-primary-500 sm:pr-4";
export const ACCOUNT_MENU_WIDTH = "w-64";

export default function AccountMenu({
  name,
  ticketNo,
  pictureEndpoint = AVATAR_ENDPOINT,
  onSignOut,
  children,
}: {
  name?: string | null;
  /** Shown in the menu ("Ticket …"). An app that shows it masked passes the masked one. */
  ticketNo?: string | null;
  /** Where this app serves the person's picture (default: AVATAR_ENDPOINT). null: no picture is kept or changed (a read-only view); the pill then shows the human icon only. */
  pictureEndpoint?: string | null;
  onSignOut: () => void;
  /** The app's own menu items, placed between the picture items and Sign out. */
  children?: React.ReactNode;
}) {
  // When the menu is closed with the mouse (a click elsewhere, or on an item), focus is NOT sent back to the name button: that would draw its keyboard-focus outline for a person who never used the keyboard.
  // Closed with the keyboard (Escape, Enter), focus returns to the button as usual.
  const usedKeyboard = React.useRef(false);
  return (
    <AvatarPicker endpoint={pictureEndpoint} owner={ticketNo}>
      {({ src, choose, remove }) => (
        <div className={ACCOUNT_PILL}>
          <button
            type="button"
            onClick={choose}
            disabled={!pictureEndpoint}
            className={ACCOUNT_PICTURE_BUTTON}
            aria-label={src ? "Change your picture" : "Choose your picture"}
            title={pictureEndpoint ? (src ? "Change your picture" : "Choose your picture") : undefined}
          >
            <UserAvatar name={name} src={src} />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label={`Account menu, ${name || "Employee"}`} className={ACCOUNT_NAME_BUTTON} onPointerDown={() => (usedKeyboard.current = false)} onKeyDown={() => (usedKeyboard.current = true)}>
                <span className="hidden min-w-0 flex-1 text-left sm:block">
                  <span className="block truncate text-[0.6875rem] font-medium leading-tight text-ink-soft">Welcome</span>
                  <span className="block truncate text-[0.875rem] font-semibold leading-tight text-ink">{name?.toUpperCase()}</span>
                </span>
                <ChevronDown className="ml-auto size-4 shrink-0 text-ink-soft" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              className={ACCOUNT_MENU_WIDTH}
              onKeyDown={() => (usedKeyboard.current = true)}
              onCloseAutoFocus={(e) => {
                if (!usedKeyboard.current) e.preventDefault();
              }}
            >
              <div className="border-b border-line px-3 pb-2.5 pt-1.5">
                <p className="truncate text-sm font-semibold text-ink">{name || "Employee"}</p>
                {ticketNo && <p className="font-mono text-xs text-ink-soft">Ticket {ticketNo}</p>}
              </div>

              {/* Choosing a picture is the round picture itself (it opens the file chooser), so the menu only offers to take it away. */}
              {pictureEndpoint && src && (
                <DropdownMenuItem className="mt-1" onSelect={remove}>
                  <ImageOff className="size-4 text-ink-soft" />
                  Remove picture
                </DropdownMenuItem>
              )}

              {children}

              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={onSignOut}
                className="text-red-600 dark:text-red-300 data-[highlighted]:bg-red-500/10 data-[highlighted]:text-red-700 dark:data-[highlighted]:text-red-200"
              >
                <LogOut className="size-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </AvatarPicker>
  );
}
