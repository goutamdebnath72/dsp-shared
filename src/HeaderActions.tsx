// src/HeaderActions.tsx   (dsp-shared)
//
// The right-hand end of the top bar, in ONE fixed order: [ light/dark button ] [ account button (picture, name, menu) ].
// The order and the gap are decided here and nowhere else, so every app's header has them the same.
// `children` is normally <AccountMenu />. Import: import HeaderActions from "dsp-shared/HeaderActions";

import * as React from "react";
import ThemeToggle from "./ThemeToggle";

export const HEADER_ACTIONS_BOX = "flex shrink-0 items-center gap-3.5 sm:gap-4";

export default function HeaderActions({ persistTo, children }: { persistTo?: string; children: React.ReactNode }) {
  return (
    <div className={HEADER_ACTIONS_BOX}>
      <ThemeToggle persistTo={persistTo} size="sm" />
      {children}
    </div>
  );
}
