import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

type FieldProps = {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
} & Omit<ComponentProps<"input">, "id">;

/**
 * Label, input, hint and error in one. 16px text so iOS does not zoom, 48px
 * tall, and the error is tied to the input for screen readers.
 */
export function Field({
  id,
  label,
  hint,
  error,
  className,
  ...input
}: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="mb-1.5 block text-small font-semibold text-ink"
      >
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hintId, errorId) || undefined}
        className={cx(
          "min-h-12 w-full rounded-card border-[1.5px] bg-paper px-3.5 text-body text-ink",
          "placeholder:text-muted/70 transition-colors",
          "focus:border-ballpoint focus:outline-3 focus:outline-ballpoint/20",
          "disabled:cursor-not-allowed disabled:bg-panel",
          error ? "border-margin" : "border-rule",
        )}
        {...input}
      />
      {hint ? (
        <p id={hintId} className="mt-1.5 text-small text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          className="mt-1.5 text-small font-medium text-margin-text"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
