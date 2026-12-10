/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import {
  cohortWhenLabel,
  seatsLabel,
} from "@/components/cohorts/CohortSummaryCard";
import { JoinCohortButton } from "@/components/cohorts/JoinCohortButton";
import { getCurrentUser } from "@/lib/current-user";
import {
  findStudentSeat,
  getPublicCohort,
  seatSalesCloseAt,
} from "@/server/services/cohort-service";

export const dynamic = "force-dynamic";

const getCohort = cache((code: string) => getPublicCohort(code));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const cohort = await getCohort(code);
  if (!cohort) return { title: "Class not found", robots: { index: false } };
  return {
    title: `${cohort.title} — group class`,
    description: `${cohort.courseName} with ${cohort.tutor.name}. ${cohortWhenLabel(cohort.startAt, cohort.durationMinutes)} (Dhaka). Seats from ৳${cohort.seatPrice}.`,
  };
}

export default async function CohortPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cohort = await getCohort(code);
  if (!cohort) notFound();

  const now = new Date();
  const user = await getCurrentUser().catch(() => null);
  const seat =
    user?.role === "STUDENT"
      ? await findStudentSeat(cohort.id, user.id, now)
      : null;

  const cancelled = cohort.status === "CANCELLED";
  const salesClosed = now >= seatSalesCloseAt(cohort.startAt);
  const full = cohort.seats.left === 0;

  let action: React.ReactNode;
  if (seat) {
    action = (
      <Link href={`/bookings/${seat.id}`} className="btn-primary w-full">
        {seat.status === "PENDING_PAYMENT" ? "Finish paying for your seat" : "Open your seat"}
      </Link>
    );
  } else if (cancelled) {
    action = (
      <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
        This class was cancelled. Anyone who paid is refunded in full.
      </p>
    );
  } else if (salesClosed) {
    action = (
      <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
        Seats have closed because this class starts soon.
      </p>
    );
  } else if (full) {
    action = (
      <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
        This class is full. A seat can open up if someone&apos;s hold runs out,
        so check back in a few minutes.
      </p>
    );
  } else if (!user) {
    action = (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(`/classes/${cohort.code}`)}`}
        className="btn-primary w-full"
      >
        Log in to take a seat
      </Link>
    );
  } else if (user.role !== "STUDENT") {
    action = (
      <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
        Only student accounts can take a seat.
      </p>
    );
  } else {
    action = <JoinCohortButton cohortId={cohort.id} seatPrice={cohort.nextSeatPrice} />;
  }

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-4">
        <Link
          href="/classes"
          className="text-sm font-semibold text-brand hover:text-brand-dark"
        >
          ← All group classes
        </Link>

        <section className="card p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Group class · {cohort.courseName}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            {cohort.title}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {cohortWhenLabel(cohort.startAt, cohort.durationMinutes)} · Dhaka time
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-cream px-3 py-2">
              <dt className="text-xs text-muted">Your seat</dt>
              <dd className="font-bold">
                {seat || full || cancelled ? `from ৳${cohort.seatPrice}` : `৳${cohort.nextSeatPrice}`}
              </dd>
            </div>
            <div className="rounded-xl bg-cream px-3 py-2">
              <dt className="text-xs text-muted">Seats</dt>
              <dd className="font-bold">
                {cancelled ? "Cancelled" : seatsLabel(cohort.seats.left, cohort.capacity)}
              </dd>
            </div>
          </dl>

          {cohort.description ? (
            <p className="mt-4 whitespace-pre-line text-sm leading-6 text-ink">
              {cohort.description}
            </p>
          ) : null}

          <div className="mt-5">{action}</div>
        </section>

        <section className="card flex items-center gap-3 p-5">
          {cohort.tutor.photoUrl ? (
            <img
              src={cohort.tutor.photoUrl}
              alt={`${cohort.tutor.name}'s profile photo`}
              className="h-12 w-12 shrink-0 rounded-full border border-line object-cover"
            />
          ) : null}
          <div className="min-w-0">
            <p className="font-bold">{cohort.tutor.name}</p>
            {cohort.tutor.university ? (
              <p className="text-sm text-muted">{cohort.tutor.university}</p>
            ) : null}
            <Link
              href={`/tutors/${cohort.tutor.slug}`}
              className="text-sm font-semibold text-brand hover:text-brand-dark"
            >
              View profile and reviews
            </Link>
          </div>
        </section>

        <section className="card p-5 text-sm leading-6 text-muted">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink">
            How group classes work
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              Everyone joins the same Google Meet. The link appears on your
              booking once your payment is confirmed.
            </li>
            <li>
              The first {cohort.minSeats} seats cost ৳{cohort.seatPrice}
              {cohort.seatPriceStep > 0
                ? `, and each seat after that costs ৳${cohort.seatPriceStep} more. Your price is fixed when you take the seat`
                : ""}
              .
            </li>
            <li>
              If you can&apos;t join, there&apos;s no refund once the class has
              run. If the tutor doesn&apos;t show, you get a full refund or a
              new time.
            </li>
            <li>
              The class runs only if at least {cohort.minSeats} students have
              paid a day before. If not, we cancel it and refund you in full.
            </li>
            <li>
              Your seat follows the normal{" "}
              <Link href="/policies/refund" className="font-semibold text-brand hover:text-brand-dark">
                refund policy
              </Link>{" "}
              if you cancel yourself.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
