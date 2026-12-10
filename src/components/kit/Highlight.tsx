import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * The highlighter mark. One per screen, behind ink text only.
 * `swipe` draws it in once on load (the hero only).
 */
export function Highlight({
  children,
  swipe = false,
  className,
}: {
  children: ReactNode;
  swipe?: boolean;
  className?: string;
}) {
  return (
    <mark className={cx("hl", swipe && "motion-safe:animate-swipe", className)}>
      {children}
    </mark>
  );
}
