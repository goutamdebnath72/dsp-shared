// src/cn.ts
//
// Joins class names and settles Tailwind conflicts (the later class wins: "text-ink" then "text-red-600" gives only "text-red-600").
// The one `cn` for every app's shared pieces. An app's own `@/lib/cn` simply re-exports this. Import: import { cn } from "dsp-shared/cn";

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
