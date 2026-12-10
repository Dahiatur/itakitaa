import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

export function chipClasses(selected = false, className?: string) {
  return cx(
    "inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-small",
    "transition-[background-color,color,border-color,box-shadow,transform] duration-150",
    selected
      ? "border-ballpoint bg-ballpoint text-white"
      : "border-ink/15 bg-paper text-ink shadow-[0_1px_0_rgb(20_26_51/0.06),0_4px_10px_-4px_rgb(20_26_51/0.18)] hover:border-ballpoint/50 hover:shadow-[0_6px_14px_-6px_rgb(35_55_198/0.35)]",
    className,
  );
}

/** A static chip (a tag, a course). */
export function Chip({
  selected,
  className,
  children,
}: {
  selected?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return <span className={chipClasses(selected, className)}>{children}</span>;
}

/** A chip that navigates, such as a course shortcut to search. */
export function ChipLink({
  selected,
  className,
  ...rest
}: { selected?: boolean } & ComponentProps<typeof Link>) {
  return (
    <Link
      className={chipClasses(
        selected,
        cx(
          "active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint",
          className,
        ),
      )}
      aria-current={selected ? "true" : undefined}
      {...rest}
    />
  );
}
