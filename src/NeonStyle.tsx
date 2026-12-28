// src/NeonStyle.tsx   (dsp-shared)
//
// Puts the neon hover style (src/neonCss.ts) into the page once, however many neon buttons there are (React keeps one <style> for the same href). Button variant="neon" already does this; use this only for a link or a button that carries NEON_CLASS itself.
import * as React from "react";
import { NEON_CSS } from "./neonCss";

export function NeonStyle() {
  return <style href="dsp-neon-hover" precedence="default">{NEON_CSS}</style>;
}
