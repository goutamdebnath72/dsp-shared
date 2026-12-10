// src/login/NeuField.tsx   (dsp-shared)
//
// One sunken round field of the sign-in card: a small icon on the left, the input, and (optionally) a button on the right (the eye that shows the password).
// It only draws the field; what the text means and when it is wrong is decided by whoever uses it.
// Used by: NeuLoginCard.tsx.

import * as React from "react";
import { cx } from "./cx";

const INPUT_CLASS =
  "w-full bg-transparent text-[length:calc(0.875*var(--u))] font-medium text-ink outline-none placeholder:text-ink-soft/75 dark:text-white dark:placeholder:text-sky-100/65";

export interface NeuFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "className"> {
  /** The small icon at the left edge. */
  icon: React.ReactNode;
  /** Draw the field red (something is wrong). */
  invalid?: boolean;
  /** A button at the right edge (it gets less padding so it sits snugly). */
  trailing?: React.ReactNode;
}

export default function NeuField({ icon, invalid = false, trailing, ...input }: NeuFieldProps) {
  return (
    <div
      className={cx(
        "flex h-11 items-center gap-2.5 rounded-full",
        trailing ? "pl-4 pr-2" : "px-4",
        invalid ? "neu-well-error" : "neu-well"
      )}
    >
      <span className="flex shrink-0 text-primary-600/80 dark:text-sky-300 [&>svg]:size-4">{icon}</span>
      <input {...input} className={INPUT_CLASS} />
      {trailing}
    </div>
  );
}
