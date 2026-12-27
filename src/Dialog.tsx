"use client";

// src/Dialog.tsx   (dsp-shared: the ONE dialog of every app; Radix underneath, the look set here).
// Import: import { DialogRoot, DialogContent, DialogTitle } from "dsp-shared/Dialog";
//
// THE CLOSE CROSS (my request, 2026-12-27): every dialog closes with the one shared cross (ModalCloseX.tsx: two white hairlines standing outside the window beside its top-right corner, sized to the window), not a button inside it.
// So the dialog is made of two boxes: the FRAME (the Radix content: it is centred, as wide as the window and it does not clip) and the WINDOW inside it (the card: border, padding, scrolling; it is where `className` goes, as before). The cross stands in the frame, outside the window, so the window's own scrolling cannot cut it.
// In a screen narrower than 64rem there is no room beside the window: the cross stands inside its top-right corner, in ink colour. In a wide screen a window never takes more than the width left after the room for the cross.
// `frameClassName` is for the frame only (the layer: `z-[90]`); `variant="drawer"` is a panel fixed to a side of the screen (className sets its place and size; its cross is inside its corner).

import * as React from "react";
import { Dialog as RadixDialog } from "radix-ui";
import { cn } from "./cn";
import ModalCloseX, { modalXRem } from "./ModalCloseX";

export const DialogRoot = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

const OVERLAY = "fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-[rise_0.18s_ease-out]";
const WINDOW = "relative max-h-[90dvh] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto rounded-[1.75rem] border border-line bg-card-solid p-6 text-ink shadow-[0_2rem_5rem_-1.25rem_rgb(0_0_0/0.45)] sm:p-7 lg:max-w-[calc(100vw-14.5rem)]";

/** The window, which tells its frame how big the cross is (the frame is as wide as its window, so it cannot measure itself with container units): the cross follows the window's width as it changes. */
function DialogWindow({ className, children }: { className?: string; children: React.ReactNode }) {
  const box = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = box.current;
    const frame = el?.parentElement;
    if (!el || !frame) return;
    const set = () => frame.style.setProperty("--modal-x", `${modalXRem(el.offsetWidth / parseFloat(getComputedStyle(document.documentElement).fontSize || "16"))}rem`);
    set();
    const watch = new ResizeObserver(set);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={box} className={cn(WINDOW, className)}>{children}</div>;
}

export function DialogContent({
  className,
  frameClassName,
  children,
  showClose = true,
  variant = "centered",
  ...props
}: React.ComponentPropsWithoutRef<typeof RadixDialog.Content> & {
  showClose?: boolean;
  frameClassName?: string;
  variant?: "centered" | "drawer";
}) {
  if (variant === "drawer") {
    return (
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={OVERLAY} />
        <RadixDialog.Content
          className={cn("fixed z-50 overflow-y-auto border border-line bg-card-solid text-ink shadow-[0_2rem_5rem_-1.25rem_rgb(0_0_0/0.45)] focus:outline-none", className)}
          {...props}
        >
          {children}
          {showClose && <ModalCloseX place="inside" label="Close" style={{ "--modal-x": "1.5rem" } as React.CSSProperties} />}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    );
  }
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className={OVERLAY} />
      <RadixDialog.Content
        className={cn("fixed left-1/2 top-1/2 z-50 w-max -translate-x-1/2 -translate-y-1/2 focus:outline-none", frameClassName)}
        {...props}
      >
        <DialogWindow className={className}>{children}</DialogWindow>
        {showClose && <ModalCloseX place="outside-inside" label="Close" />}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

export function DialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("mb-4 pr-8", className)} {...props} />
  );
}

export const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof RadixDialog.Title>,
  React.ComponentPropsWithoutRef<typeof RadixDialog.Title>
>(({ className, ...props }, ref) => (
  <RadixDialog.Title
    ref={ref}
    className={cn("font-heading text-2xl font-bold text-ink", className)}
    {...props}
  />
));
DialogTitle.displayName = "DialogTitle";

export const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof RadixDialog.Description>,
  React.ComponentPropsWithoutRef<typeof RadixDialog.Description>
>(({ className, ...props }, ref) => (
  <RadixDialog.Description
    ref={ref}
    className={cn("mt-1 text-sm text-ink-soft", className)}
    {...props}
  />
));
DialogDescription.displayName = "DialogDescription";

export function DialogFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("mt-6 flex flex-wrap items-center justify-end gap-2.5", className)}
      {...props}
    />
  );
}
