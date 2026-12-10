import type { ReactNode } from "react";
import { cx } from "./cx";
import { Illustration, type IllustrationName } from "./Illustration";

/** A friendly dead end that always offers a next step. */
export function EmptyState({
  title,
  children,
  action,
  className,
  illustration,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Optional drawing above the title, e.g. "empty-notebook". */
  illustration?: IllustrationName;
}) {
  return (
    <div
      className={cx(
        "ruled rounded-card border border-rule px-6 py-10 text-center sm:px-10",
        className,
      )}
    >
      {illustration ? (
        <Illustration name={illustration} className="mx-auto mb-4 w-36 sm:w-44" />
      ) : null}
      <h3 className="text-title font-bold">{title}</h3>
      {children ? (
        <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
