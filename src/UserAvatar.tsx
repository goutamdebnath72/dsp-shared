// src/UserAvatar.tsx   (dsp-shared: the ONE avatar of every app)
//
// The small round picture (like a mail avatar) that stands for a person (top bar, menus). The SIZE is fixed here and is the same whatever it shows:
//   the person's own picture (`src`), else the human-shaped icon (the default for everybody).
// Change the size or the shape by changing AVATAR_BOX only. Import: import UserAvatar from "dsp-shared/UserAvatar";

import { UserRound } from "lucide-react";
import { cn } from "./cn";

export const AVATAR_BOX = "size-8 shrink-0 rounded-full";

export default function UserAvatar({ name, src, className }: { name?: string | null; /** The person's own picture (a data URL or a path). */ src?: string | null; className?: string }) {
  if (src) {
    return (
      <span className={cn(AVATAR_BOX, "block overflow-hidden border border-line bg-white", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small data URL kept in the browser: nothing for the image optimiser to do */}
        <img src={src} alt={name || "User"} width={64} height={64} className="size-full object-cover" />
      </span>
    );
  }
  return (
    <span aria-hidden className={cn(AVATAR_BOX, "grid place-items-center bg-primary-500/12 text-primary-700 dark:bg-primary-400/15 dark:text-primary-300", className)}>
      <UserRound className="size-5" />
    </span>
  );
}
