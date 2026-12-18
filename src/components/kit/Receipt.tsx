import type { ReactNode } from "react";
import { cx } from "./cx";

/** Thermal-paper receipt for anything about money (D075). Rows use `ReceiptRow`. */
export function Receipt({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("receipt p-5", className)}>{children}</div>;
}

export function ReceiptRow({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="receipt-row">
      <span className="text-muted">{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}
