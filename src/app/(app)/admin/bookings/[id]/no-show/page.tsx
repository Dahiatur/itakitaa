import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { DateTime } from "luxon";
import { AdminAttendanceEvidence } from "@/components/admin/AdminAttendanceEvidence";
import { AdminChatTranscript } from "@/components/admin/AdminChatTranscript";
import { AdminNoShowDecision } from "@/components/admin/AdminNoShowDecision";
import { TIMEZONE } from "@/config/booking";
import { TUTOR_NO_SHOW_GOODWILL_BDT } from "@/config/payments";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";
import { completionSplit } from "@/lib/money";
import { getAttendanceEvidence } from "@/server/services/attendance-queries";
import { getAdminChatData } from "@/server/services/chat-service";
import { getAdminBookingDetail } from "@/server/services/payment-queries";

export const metadata: Metadata = {
  title: "No-show decision",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function AdminNoShowPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/bookings/${id}/no-show`);
  if (!adminCan(user, "bookings.manage")) notFound();

  const booking = await getAdminBookingDetail(id);
  if (!booking) notFound();

  const now = new Date();
  const [evidence, chat, confirmedSeats] = await Promise.all([
    getAttendanceEvidence(booking.id, now),
    getAdminChatData(booking.id),
    booking.cohortId
      ? prisma.booking.count({
          where: {
            cohortId: booking.cohortId,
            status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
          },
        })
      : Promise.resolve(0),
  ]);
  if (!evidence) notFound();

  const decidable =
    booking.status === "CONFIRMED" || booking.status === "COMPLETION_PENDING";
  const amountDue = booking.payment?.amountDue ?? booking.sessionFee;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-accent-soft text-accent">No-show decision</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            {booking.code}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {booking.student.name} with {booking.tutor.user.name} ·{" "}
            {booking.courseName}
            {booking.cohortId ? " · group class seat" : ""} ·{" "}
            {dateTime.format(booking.startAt)}
          </p>
        </div>
        <Link
          href={`/admin/bookings/${booking.id}`}
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to booking
        </Link>
      </div>

      <ol className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
        {["Read what the records show", "Check the chat", "Confirm the outcome"].map(
          (step, index) => (
            <li
              key={step}
              className="flex items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-paper">
                {index + 1}
              </span>
              {step}
            </li>
          ),
        )}
      </ol>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <AdminAttendanceEvidence
            evidence={evidence}
            startAt={booking.startAt}
            studentName={booking.student.name}
            tutorName={booking.tutor.user.name}
            isGroupSeat={booking.cohortId !== null}
          />
          <AdminChatTranscript messages={chat.messages} reports={chat.reports} />
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {decidable ? (
            <AdminNoShowDecision
              bookingId={booking.id}
              suggestedParty={evidence.assessment.suggestedParty}
              money={{
                amountDue,
                goodwill: TUTOR_NO_SHOW_GOODWILL_BDT,
                tutorPayout: completionSplit(amountDue, booking.commissionPercent)
                  .tutorPayout,
              }}
              studentName={booking.student.name}
              tutorName={booking.tutor.user.name}
              cohort={
                booking.cohortId
                  ? {
                      id: booking.cohortId,
                      confirmedSeats,
                      started: booking.startAt <= now,
                    }
                  : null
              }
              minDate={DateTime.now().setZone(TIMEZONE).toISODate() ?? ""}
            />
          ) : (
            <section className="card p-5 text-sm leading-6 text-muted">
              <h2 className="text-base font-bold text-ink">No decision to make</h2>
              <p className="mt-2">
                A no-show can be recorded on a confirmed session, before or
                after it ends. This one is{" "}
                <strong className="text-ink">
                  {booking.status.replaceAll("_", " ").toLowerCase()}
                </strong>
                {booking.status === "DISPUTED" && booking.dispute
                  ? ", so decide it from the dispute case."
                  : "."}
              </p>
              {booking.status === "DISPUTED" && booking.dispute ? (
                <Link
                  href={`/admin/disputes/${booking.dispute.id}`}
                  className="btn-secondary mt-3 min-h-10 px-3 py-2 text-sm"
                >
                  Open the dispute
                </Link>
              ) : null}
            </section>
          )}

          <div className="card p-5 text-sm leading-6 text-muted">
            <h2 className="text-base font-bold text-ink">The rules</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Student absent, tutor present: no refund, tutor paid in full.</li>
              <li>
                Tutor absent: full refund plus ৳{TUTOR_NO_SHOW_GOODWILL_BDT}{" "}
                goodwill, or a new time if the student prefers. The tutor gets
                a no-show strike either way.
              </li>
              <li>The same rules apply to 1-on-1 sessions and group classes.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
