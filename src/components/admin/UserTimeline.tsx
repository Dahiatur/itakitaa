import Link from "next/link";
import { cx } from "@/components/kit/cx";
import type { TimelineEvent } from "@/lib/people";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const DOT: Record<TimelineEvent["tone"], string> = {
  neutral: "bg-rule",
  brand: "bg-ballpoint",
  warning: "bg-margin",
  highlight: "bg-highlighter",
};

/** Everything that happened to one account, newest first (D063). */
export function UserTimeline({ events }: { events: TimelineEvent[] }) {
  return (
    <section className="card p-5" aria-labelledby="timeline-heading">
      <h2 id="timeline-heading" className="text-base font-bold">
        Timeline
      </h2>
      <p className="mt-1 text-xs text-muted">
        Sign-up, verifications, bookings, payments, refunds, reports, flags, strikes, notes and admin actions.
      </p>
      {events.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nothing yet.</p>
      ) : (
        <ol className="mt-4 space-y-0">
          {events.map((event, index) => (
            <li key={`${event.kind}-${index}`} className="relative flex gap-3 pb-4 last:pb-0">
              <span aria-hidden className="relative flex w-3 shrink-0 justify-center">
                <span className={cx("mt-1.5 size-2.5 rounded-full", DOT[event.tone])} />
                {index < events.length - 1 ? (
                  <span className="absolute top-4 bottom-0 w-px bg-rule" />
                ) : null}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">
                  {event.href ? (
                    <Link href={event.href} className="hover:text-ballpoint hover:underline">
                      {event.title}
                    </Link>
                  ) : (
                    event.title
                  )}
                </p>
                {event.detail ? (
                  <p className="line-clamp-3 whitespace-pre-wrap wrap-break-word text-xs leading-5 text-muted">
                    {event.detail}
                  </p>
                ) : null}
                <p className="text-xs text-muted">{dateTime.format(event.at)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
