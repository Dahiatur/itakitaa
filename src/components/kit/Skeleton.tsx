import { cx } from "./cx";

/** A placeholder block. Size it like the real content so nothing jumps. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cx("animate-pulse rounded-md bg-rule/70", className)}
    />
  );
}

/** Same footprint as TutorSummaryCard. */
export function TutorCardSkeleton() {
  return (
    <div
      aria-hidden
      className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-start gap-3 rounded-card border border-rule bg-paper p-3"
    >
      <Skeleton className="size-14 rounded-card" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="h-5 w-32" />
      </div>
      <Skeleton className="h-5 w-14" />
    </div>
  );
}
