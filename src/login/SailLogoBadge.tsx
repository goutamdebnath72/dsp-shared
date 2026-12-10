// src/login/SailLogoBadge.tsx   (dsp-shared)
//
// The SAIL logo on a white round badge that sits at the top of the sign-in card.
// Needs the picture /sail-logo.png in the app's public folder.
// Used by: NeuLoginCard.tsx.

import Image from "next/image";

export default function SailLogoBadge() {
  return (
    <div className="-mt-3.5 mb-2.5 grid size-22 place-items-center rounded-full bg-white shadow-[0_0_0_calc(0.16*var(--u))_rgb(255_255_255/0.85),0_calc(0.35*var(--u))_calc(1*var(--u))_rgb(110_140_175/0.3)] dark:shadow-[0_0_0_calc(0.16*var(--u))_rgb(186_230_253/0.25),0_calc(0.45*var(--u))_calc(1.25*var(--u))_rgb(0_0_0/0.75),0_0_calc(1.1*var(--u))_rgb(56_189_248/0.28)]">
      <Image
        src="/sail-logo.png"
        alt="SAIL"
        width={686}
        height={720}
        priority
        className="h-auto w-[68%] -translate-y-[4%] object-contain"
      />
    </div>
  );
}
