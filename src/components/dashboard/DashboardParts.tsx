import Link from "next/link";
import type { ReactNode } from "react";
import {
  CaretRight,
  CheckCircle,
  NotePencil,
  Star,
  UserCircle,
  Wallet,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Avatar, Badge, ButtonLink, Illustration, Price, buttonClasses } from "@/components/kit";
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_TONE,
  type DashboardBookingStatus,
} from "@/lib/dashboard";
import { dhakaTimeLabel } from "@/lib/slots";

const dayNumber = new Intl.DateTimeFormat("en-BD", { day: "numeric", timeZone: "Asia/Dhaka" });
const monthShort = new Intl.DateTimeFormat("en-BD", { month: "short", timeZone: "Asia/Dhaka" });

export function StatusBadge({ status }: { status: string }) {
  const key = status as DashboardBookingStatus;
  return (
    <Badge tone={BOOKING_STATUS_TONE[key] ?? "neutral"} className="whitespace-nowrap">
      {BOOKING_STATUS_LABEL[key] ?? status}
    </Badge>
  );
}

/** A plain card with a header row, used for every block on the page. */
export function Panel({
  title,
  action,
  children,
  id,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  id: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className="min-w-0 overflow-hidden rounded-card border border-rule bg-paper"
    >
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-rule px-4 sm:px-5">
        <h2 id={id} className="font-sans text-body font-semibold tracking-normal">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
    >
      {children}
    </Link>
  );
}

export function EmptyRow({
  children,
  illustration = false,
}: {
  children: ReactNode;
  illustration?: boolean;
}) {
  return (
    <div className="px-4 py-8 text-center text-small text-muted sm:px-5">
      {illustration ? <Illustration name="empty-notebook" className="mx-auto mb-3 w-28" /> : null}
      <p>{children}</p>
    </div>
  );
}

export type SessionRowData = {
  id: string;
  href: string;
  startAt: Date;
  title: string;
  detail: string;
  status: string | null;
  price: number | null;
};

/** One session as a list row: date, what, who, status, price. */
export function SessionRow({ row }: { row: SessionRowData }) {
  return (
    <li>
      <Link
        href={row.href}
        className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-panel sm:px-5"
      >
        <span className="flex w-10 shrink-0 flex-col items-center text-center">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-muted">
            {monthShort.format(row.startAt)}
          </span>
          <span className="font-display text-[1.25rem] font-bold leading-none">
            {dayNumber.format(row.startAt)}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{row.title}</span>
          <span className="block text-small text-muted">
            {dhakaTimeLabel(row.startAt)} · {row.detail}
          </span>
          {row.status ? (
            <span className="mt-1 block sm:hidden">
              <StatusBadge status={row.status} />
            </span>
          ) : null}
        </span>
        {row.status ? (
          <span className="hidden sm:block">
            <StatusBadge status={row.status} />
          </span>
        ) : null}
        {row.price === null ? null : <Price amount={row.price} className="text-small" />}
        <CaretRight
          aria-hidden
          className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
        />
      </Link>
    </li>
  );
}

export type NextSessionData = {
  bookingId: string;
  href: string;
  day: string;
  time: string;
  title: string;
  withName: string;
  photoUrl: string | null;
  status: string;
  hasLink: boolean;
  joinNow: boolean;
  inProgress: boolean;
};

export function NextSession({ session }: { session: NextSessionData }) {
  return (
    <Panel
      id="next-heading"
      title="Next session"
      action={
        session.inProgress ? (
          <Badge tone="brand">Happening now</Badge>
        ) : (
          <StatusBadge status={session.status} />
        )
      }
    >
      <div className="flex flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <p className="font-display text-[1.75rem] font-bold leading-tight">{session.day}</p>
          <p className="text-muted">{session.time}</p>
          <p className="mt-3 font-semibold">{session.title}</p>
          <div className="mt-2 flex items-center gap-2 text-small text-muted">
            <Avatar
              name={session.withName}
              photoUrl={session.photoUrl}
              className="size-8 rounded-full text-small"
            />
            <span className="min-w-0 truncate">{session.withName}</span>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          {session.joinNow ? (
            <>
              {/* A plain anchor: prefetching this route would log a join that never happened. */}
              <a
                href={`/api/bookings/${session.bookingId}/join`}
                target="_blank"
                rel="noreferrer"
                className={buttonClasses({ size: "lg" })}
              >
                Join session
              </a>
              <PanelLink href={session.href}>View details</PanelLink>
            </>
          ) : (
            <>
              <ButtonLink href={session.href} variant="secondary">
                View details
              </ButtonLink>
              <p className="text-small text-muted">
                {session.hasLink
                  ? "Join opens 15 minutes before the start."
                  : "There's no meeting link yet. Please contact support."}
              </p>
            </>
          )}
        </div>
      </div>
    </Panel>
  );
}

const TODO_ICON = {
  profile: UserCircle,
  pay: Wallet,
  confirm: CheckCircle,
  disputed: WarningCircle,
  notes: NotePencil,
  rate: Star,
} as const;

export type TodoItem = {
  key: string;
  kind: keyof typeof TODO_ICON;
  href: string;
  title: string;
  detail: string;
  action: string;
  /** A deadline: shown in the warning colour. */
  urgent?: boolean;
};

export function TodoList({ items }: { items: TodoItem[] }) {
  return (
    <Panel id="todo-heading" title="To do">
      <ul className="divide-y divide-rule">
        {items.map((item) => {
          const Icon = TODO_ICON[item.kind];
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-panel sm:px-5"
              >
                <Icon aria-hidden className="size-6 shrink-0 text-ballpoint" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{item.title}</span>
                  <span className={`block text-small ${item.urgent ? "text-margin-text" : "text-muted"}`}>
                    {item.detail}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center rounded-full border border-rule px-3 py-1.5 text-small font-semibold text-ballpoint group-hover:border-ballpoint/40">
                  {item.action}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
