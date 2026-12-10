"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Button, Sheet } from "@/components/kit";

/** Opens the filter form in a bottom sheet on phones. */
export function FilterSheetButton({
  count,
  children,
}: {
  count: number;
  children: ReactNode;
}) {
  return (
    <Sheet
      title="Filters"
      description="Narrow the list. Your search stays."
      trigger={
        <Button variant="secondary" className="shrink-0">
          <SlidersHorizontal aria-hidden className="size-4" />
          Filters{count > 0 ? ` (${count})` : ""}
        </Button>
      }
    >
      {children}
    </Sheet>
  );
}
