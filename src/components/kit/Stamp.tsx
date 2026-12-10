import { Check } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * Verification stamp. Always say what was checked: "ID checked",
 * "Got A+ in EEE 101". Never a bare tick.
 */
export function Stamp({
  children,
  animate = false,
  className,
}: {
  children: ReactNode;
  animate?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cx("stamp", animate && "motion-safe:animate-stamp", className)}
    >
      <Check aria-hidden weight="bold" className="size-3" />
      {children}
    </span>
  );
}
