import Link from "next/link";
import {
  CalendarBlank,
  Clock,
  UserCircle,
  UsersThree,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import {
  canJoinNow,
  dayLabel,
  effectiveStatus,
  groupByClass,
  leadSeat,
  pastForTutor,
  sortDashboard,
} from "@/lib/dashboard";
import { prisma } from "@/lib/db";
import { dhakaDateLabel, dhakaTimeLabel } from "@/lib/slots";
import { sectionLabels } from "@/lib/tutor-changes";
import { getOpenChangeRequest } from "@/server/services/tutor-change-service";
import { getLatestTutorEdit } from "@/server/services/tutor-edit-service";
import { listDashboardBookings, type DashboardBookingRow } from "@/server/services/booking-service";
import { listTutorCohorts } from "@/server/services/cohort-service";
import { getTutorPayoutSummary } from "@/server/services/payout-queries";
import { getTutorRatingSummary } from "@/server/services/review-queries";
import { listNotesDueForTutor } from "@/server/services/session-note-service";
import {
  AccountCard,
  HelpCard,
  SetupCard,
  TutorPayoutCard,
  TutorRatingCard,
  type SetupStep,
} from "./DashboardCards";
import {
  EmptyRow,
  NextSession,
  Panel,
  PanelLink,
  SessionRow,
  TodoList,
  type SessionRowData,
  type TodoItem,
} from "./DashboardParts";

type User = Parameters<typeof AccountCard>[0]["user"] & { id: string };

const SHORTCUTS = [
  { href: "/tutor/availability", label: "Weekly hours", Icon: Clock },
  { href: "/tutor/payouts", label: "Payouts", Icon: Wallet },
  // The phone's bottom bar already carries these three.
  { href: "/tutor/bookings", label: "My bookings", Icon: CalendarBlank, wide: true },
  { href: "/tutor/classes", label: "Group classes", Icon: UsersThree, wide: true },
  { href: "/tutor/profile", label: "Your profile", Icon: UserCircle, wide: true },
];

const PAID = new Set(["CONFIRMED", "COMPLETION_PENDING", "COMPLETED", "DISPUTED"]);
const titleOf = (b: DashboardBookingRow) => b.cohort?.title ?? b.courseName;
const students = (count: number) => `${count} student${count === 1 ? "" : "s"}`;

/** One line for a session: the student's name, or the size of the group class. */
function describe(group: DashboardBookingRow[], now: Date) {
  const lead = leadSeat(group, now);
  if (!lead.cohortId) return lead.student.name;
  const paid = group.filter((b) => PAID.has(b.status)).length;
  if (paid > 0) return `Group class · ${students(paid)}`;
  const status = effectiveStatus(lead, now);
  return status === "PENDING_PAYMENT" || status === "PAYMENT_SUBMITTED"
    ? "Group class · waiting for payment"
    : "Group class";
}

function profileStep(
  profile: { status: string; rejectionReason: string | null } | null,
  askedFor: string | null,
): SetupStep {
  const base = { key: "profile", href: "/tutor/profile" };
  switch (profile?.status) {
    case "APPROVED":
      return { ...base, state: "done", label: "Profile approved", detail: "Students can find you." };
    case "PENDING_REVIEW":
      return {
        ...base,
        state: "waiting",
        label: "Profile in review",
        detail: "Our team is checking it. There's nothing to do for now.",
      };
    case "REJECTED":
      return {
        ...base,
        state: "todo",
        label: "Fix your profile",
        detail: askedFor
          ? `Change asked: ${askedFor}.`
          : (profile.rejectionReason ?? "Open your profile to see what to change."),
      };
    case "SUSPENDED":
      return {
        key: "profile",
        href: "/support",
        state: "todo",
        label: "Your profile is hidden",
        detail: "Please contact support.",
      };
    default:
      return {
        ...base,
        state: "todo",
        label: "Complete your profile",
        detail: "Add your details and send it for review.",
      };
  }
}

export async function TutorDashboard({ user, now }: { user: User; now: Date }) {
  const profile = await prisma.tutorProfile.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      status: true,
      rejectionReason: true,
      _count: { select: { availability: true } },
    },
  });
  const [request, edit] = profile
    ? await Promise.all([getOpenChangeRequest(profile.id), getLatestTutorEdit(profile.id)])
    : [null, null];
  // Once a fix is waiting for review, there is nothing left for the tutor to do.
  const askedFor = request && edit?.status !== "PENDING" ? sectionLabels(request.items) : null;
  const [bookings, cohorts, notesDue, payout, rating] = await Promise.all([
    listDashboardBookings(user.id, "tutor"),
    listTutorCohorts(user.id, { now }),
    listNotesDueForTutor(user.id, { now }),
    profile ? getTutorPayoutSummary(profile.id, { now }) : null,
    getTutorRatingSummary(user.id),
  ]);
  const { next, todo, upcoming, ended } = sortDashboard(bookings, "tutor", now);

  const hasHours = (profile?._count.availability ?? 0) > 0;
  const steps: SetupStep[] = [
    profileStep(profile, askedFor),
    {
      key: "hours",
      href: "/tutor/availability",
      state: hasHours ? "done" : "todo",
      label: "Set your weekly hours",
      detail: hasHours ? "Students can book your open times." : "Students can't book you until you do.",
    },
    {
      key: "bkash",
      href: "/tutor/payouts",
      state: payout?.hasNumber ? "done" : "todo",
      label: "Add your bKash number",
      detail: payout?.hasNumber
        ? "Payouts go to your confirmed number."
        : "We pay every Sunday to a number you confirm.",
    },
  ];
  const needsSetup = steps.some((step) => step.state !== "done");

  // `next` leads its group, so a group class's other seats are folded into it.
  const groups = groupByClass(next ? [next, ...upcoming] : upcoming);
  const nextGroup = next ? groups[0]! : null;
  const later = [
    ...groups.slice(next ? 1 : 0).map((group): SessionRowData => {
      const lead = leadSeat(group, now);
      return {
        id: lead.id,
        href: `/bookings/${lead.id}`,
        startAt: lead.startAt,
        title: titleOf(lead),
        detail: describe(group, now),
        status: effectiveStatus(lead, now),
        price: lead.cohortId ? null : lead.sessionFee,
      };
    }),
    // A class nobody has joined yet has no booking, so it is added here.
    ...cohorts
      .filter((c) => c.status === "OPEN" && c.endAt > now && c.seats.taken === 0)
      .map((c): SessionRowData => ({
        id: c.id,
        href: "/tutor/classes",
        startAt: c.startAt,
        title: c.title,
        detail: "Group class · no students yet",
        status: null,
        price: null,
      })),
  ].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

  const items: TodoItem[] = [];
  if (askedFor && profile?.status === "APPROVED") {
    items.push({
      key: "profile",
      kind: "profile",
      href: "/tutor/profile",
      title: "Update your profile",
      detail: `Our team asked you to change: ${askedFor}`,
      action: "Update",
    });
  }
  for (const kind of ["confirm", "disputed"] as const) {
    const rows = todo.filter((t) => t.kind === kind).map((t) => t.row);
    for (const group of groupByClass(rows)) {
      const lead = group[0]!;
      const when = `${titleOf(lead)} · ${dhakaDateLabel(lead.startAt)}`;
      items.push({
        key: `${kind}-${lead.id}`,
        kind,
        href: `/bookings/${lead.id}`,
        title:
          kind === "disputed"
            ? "A problem is under review"
            : lead.cohortId
              ? `Confirm ${group.length} seat${group.length === 1 ? "" : "s"} in your group class`
              : `Did your session with ${lead.student.name} happen?`,
        detail: when,
        action: kind === "disputed" ? "Open" : "Confirm",
      });
    }
  }
  for (const group of groupByClass(notesDue)) {
    const lead = group[0]!;
    items.push({
      key: `notes-${lead.id}`,
      kind: "notes",
      href: `/bookings/${lead.id}#notes`,
      title: `Write notes for ${lead.cohort?.title ?? lead.student.name}`,
      detail: `${lead.courseName} · ${dhakaDateLabel(lead.endAt)}`,
      action: "Write",
    });
  }

  const past = groupByClass(pastForTutor(ended, bookings, now)).slice(0, 8);

  return (
    <>
      <nav aria-label="Tutor shortcuts" className="mt-5">
        <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {SHORTCUTS.map(({ href, label, Icon, wide }) => (
            <li key={href} className={wide ? "hidden sm:block" : undefined}>
              <Link
                href={href}
                className="flex min-h-11 items-center gap-2 rounded-card border border-rule px-3.5 text-small font-semibold transition-colors hover:bg-panel"
              >
                <Icon aria-hidden className="size-5 text-ballpoint" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-6">
          {needsSetup ? <SetupCard steps={steps} /> : null}
          {next && nextGroup ? (
            <NextSession
              session={{
                bookingId: next.id,
                href: `/bookings/${next.id}`,
                day: dayLabel(next.startAt, now),
                time: `${dhakaTimeLabel(next.startAt)} to ${dhakaTimeLabel(next.endAt)}`,
                title: titleOf(next),
                withName: describe(nextGroup, now),
                photoUrl: null,
                status: next.status,
                hasLink: Boolean(next.meetLink),
                joinNow: Boolean(next.meetLink) && canJoinNow(next.startAt, next.endAt, now),
                inProgress: next.startAt <= now,
              }}
            />
          ) : later.length === 0 ? (
            <Panel id="next-heading" title="Next session">
              <EmptyRow illustration>New bookings will appear here as students book your time.</EmptyRow>
            </Panel>
          ) : null}
          {items.length > 0 ? <TodoList items={items} /> : null}

          {later.length > 0 ? (
            <Panel
              id="upcoming-heading"
              title="Coming up"
              action={<PanelLink href="/tutor/bookings">All bookings</PanelLink>}
            >
              <ul className="divide-y divide-rule">
                {later.map((row) => (
                  <SessionRow key={row.id} row={row} />
                ))}
              </ul>
            </Panel>
          ) : null}

          {past.length > 0 ? (
            <Panel id="past-heading" title="Past sessions">
              <ul className="divide-y divide-rule">
                {past.map((group) => {
                  const lead = leadSeat(group, now);
                  return (
                    <SessionRow
                      key={lead.id}
                      row={{
                        id: lead.id,
                        href: `/bookings/${lead.id}`,
                        startAt: lead.startAt,
                        title: titleOf(lead),
                        detail: describe(group, now),
                        status: effectiveStatus(lead, now),
                        price: lead.cohortId ? null : lead.sessionFee,
                      }}
                    />
                  );
                })}
              </ul>
            </Panel>
          ) : null}
        </div>

        <div className="space-y-6">
          {payout?.hasNumber ? <TutorPayoutCard summary={payout} /> : null}
          {rating ? <TutorRatingCard summary={rating} /> : null}
          <AccountCard user={user} />
          <HelpCard />
        </div>
      </div>
    </>
  );
}
