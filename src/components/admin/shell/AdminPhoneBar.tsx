"use client";

import { useState } from "react";
import { CaretDown } from "@phosphor-icons/react";
import { Sheet } from "@/components/kit/Sheet";
import { AdminNav, type AdminNavBadges } from "./AdminNav";
import { AdminSearchBox } from "./AdminSearchBox";

/**
 * Phones and tablets: search, and a button that opens every section in a
 * bottom sheet. The public bottom bar is hidden on admin pages (D082).
 */
export function AdminPhoneBar({
  badges,
  allowed,
  waiting,
}: {
  badges: AdminNavBadges;
  allowed: string[];
  /** Total items waiting across queues, shown on the button. */
  waiting: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mb-5 flex items-center gap-2 lg:hidden">
      <div className="min-w-0 flex-1">
        <AdminSearchBox />
      </div>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Admin sections"
        description={
          waiting === 0
            ? "Nothing waiting right now."
            : `${waiting} ${waiting === 1 ? "item" : "items"} waiting across the queues.`
        }
        trigger={
          <button
            type="button"
            className="btn-secondary inline-flex min-h-10 items-center gap-1.5 px-3 py-2 text-sm"
          >
            Sections
            {waiting > 0 ? (
              <span className="rounded-full bg-ballpoint px-1.5 text-xs font-semibold text-white tabular-nums">
                {waiting > 99 ? "99+" : waiting}
              </span>
            ) : null}
            <CaretDown aria-hidden size={14} />
          </button>
        }
      >
        <div>
          <AdminNav badges={badges} allowed={allowed} onNavigate={() => setOpen(false)} />
        </div>
      </Sheet>
    </div>
  );
}
