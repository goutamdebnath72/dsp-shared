// src/login/cx.ts   (dsp-shared)
//
// Joins class names, skipping the ones that are false or empty: cx("a", isOn && "b") gives "a b" or "a".
// It exists so this folder needs nothing from the rest of the app (no clsx, no tailwind-merge); none of the classes here fight each other, so no merging is needed.
// Used by: NeuLoginCard.tsx, NeuField.tsx.

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
