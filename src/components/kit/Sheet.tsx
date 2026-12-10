"use client";

import type { ReactNode } from "react";
import { Drawer } from "vaul";

/**
 * Bottom sheet for filters and confirmations. Drag down or tap outside to
 * close. Built on Vaul, which handles focus trapping and Escape.
 */
export function Sheet({
  trigger,
  title,
  description,
  children,
  open,
  onOpenChange,
}: {
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Drawer.Trigger asChild>{trigger}</Drawer.Trigger> : null}
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/40" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] max-w-lg flex-col rounded-t-[1.25rem] bg-paper shadow-lift outline-none">
          <div
            aria-hidden
            className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-rule"
          />
          <div className="overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
            <Drawer.Title className="font-display text-title font-bold">
              {title}
            </Drawer.Title>
            {description ? (
              <Drawer.Description className="mt-1 text-small text-muted">
                {description}
              </Drawer.Description>
            ) : null}
            <div className="mt-4">{children}</div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
