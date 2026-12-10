import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "marker";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-ballpoint text-white hover:bg-ballpoint-dark",
  secondary:
    "border-[1.5px] border-ballpoint bg-paper text-ballpoint hover:bg-ballpoint-soft",
  ghost: "text-ballpoint hover:bg-ballpoint-soft",
  /** Highlighter button for dark sections only (one per screen). */
  marker: "bg-highlighter text-ink hover:bg-highlighter/85",
  danger:
    "border-[1.5px] border-margin bg-paper text-margin-text hover:bg-margin-soft",
};

const sizes: Record<Size, string> = {
  sm: "min-h-10 px-3.5 text-small",
  md: "min-h-11 px-4 text-body",
  lg: "min-h-12 px-5 text-[1.0625rem]",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  block = false,
  className,
}: {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  className?: string;
} = {}) {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-card font-semibold",
    "transition-[background-color,color,transform] duration-150 active:scale-[0.97]",
    "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint",
    "disabled:pointer-events-none disabled:opacity-55",
    variants[variant],
    sizes[size],
    block && "w-full",
    className,
  );
}

type Common = {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  children: ReactNode;
};

/** A real <button>. For navigation use ButtonLink. */
export function Button({
  variant,
  size,
  block,
  className,
  type = "button",
  ...rest
}: Common & ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, block, className })}
      {...rest}
    />
  );
}

/** Looks like a button, navigates like a link. */
export function ButtonLink({
  variant,
  size,
  block,
  className,
  ...rest
}: Common & ComponentProps<typeof Link>) {
  return (
    <Link
      className={buttonClasses({ variant, size, block, className })}
      {...rest}
    />
  );
}
