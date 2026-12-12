import type { DisputeClock } from "@/lib/disputes";

function hoursLeft(until: Date, now: Date): string {
  const hours = Math.ceil((until.getTime() - now.getTime()) / 3_600_000);
  if (hours <= 0) return "now";
  if (hours < 48) return `${hours} h left`;
  return `${Math.ceil(hours / 24)} days left`;
}

function hoursAgo(since: Date, now: Date): string {
  const hours = Math.floor((now.getTime() - since.getTime()) / 3_600_000);
  return hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} days`;
}

/** Stage and deadline of a dispute (D062). */
export function DisputeClockBadge({
  clock,
  now,
}: {
  clock: DisputeClock;
  now: Date;
}) {
  if (clock.stage === "CLOSED") {
    return <span className="pill bg-cream text-muted">Closed</span>;
  }
  if (clock.stage === "OVERDUE") {
    return (
      <span className="pill bg-danger-soft text-danger">
        Decision overdue by {hoursAgo(clock.decideBy, now)}
      </span>
    );
  }
  if (clock.stage === "READY") {
    return (
      <span className="pill bg-accent-soft text-accent">
        Ready to decide · {hoursLeft(clock.decideBy, now)}
      </span>
    );
  }
  return (
    <span className="pill bg-cream text-muted">
      Waiting for reply · {hoursLeft(clock.replyDueAt, now)}
    </span>
  );
}
