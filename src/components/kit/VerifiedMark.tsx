import { Check } from "@phosphor-icons/react/dist/ssr";
import { cx } from "./cx";

/** Sits right after a verified tutor's name: a tick and the word. */
export function VerifiedMark({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-sans text-small font-semibold tracking-normal text-ballpoint",
        className,
      )}
    >
      <Check aria-hidden weight="bold" className="size-3.5" />
      Verified
    </span>
  );
}
