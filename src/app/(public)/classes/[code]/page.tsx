/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import {
  ArrowLeft,
  CalendarBlank,
  Clock,
  ShieldCheck,
  UsersThree,
  VideoCamera,
} from "@phosphor-icons/react/dist/ssr";
import {
  cohortWhenLabel,
  seatsLabel,
} from "@/components/cohorts/CohortSummaryCard";
import { JoinCohortButton } from "@/components/cohorts/JoinCohortButton";
import { ButtonLink, Price, SeatMeter, Stamp } from "@/components/kit";
import { dhakaDateLabel, dhakaTimeLabel } from "@/lib/slots";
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
      <ButtonLink href={`/bookings/${seat.id}`} block size="lg">
        {seat.status === "PENDING_PAYMENT" ? "Finish paying for your seat" : "Open your seat"}
      </ButtonLink>
    );
  } else if (cancelled) {
    action = (
      <p className="rounded-card border border-rule bg-panel px-4 py-3 text-small text-muted">
        This class was cancelled. Anyone who paid is refunded in full.
      </p>
    );
  } else if (salesClosed) {
    action = (
      <p className="rounded-card border border-rule bg-panel px-4 py-3 text-small text-muted">
        Seats have closed because this class starts soon.
      </p>
    );
  } else if (full) {
    action = (
      <p className="rounded-card border border-rule bg-panel px-4 py-3 text-small text-muted">
        This class is full. A seat can open up if someone&apos;s hold runs out,
        so check back in a few minutes.
      </p>
    );
  } else if (!user) {
    action = (
      <ButtonLink
        href={`/login?callbackUrl=${encodeURIComponent(`/classes/${cohort.code}`)}`}
        block
        size="lg"
      >
        Log in to take a seat
      </ButtonLink>
    );
  } else if (user.role !== "STUDENT") {
    action = (
      <p className="rounded-card border border-rule bg-panel px-4 py-3 text-small text-muted">
        Only student accounts can take a seat.
      </p>
    );
  } else {
    action = <JoinCohortButton cohortId={cohort.id} seatPrice={cohort.nextSeatPrice} />;
  }

  const taken = cohort.capacity - cohort.seats.left;
  const priceShown = seat || full || cancelled ? cohort.seatPrice : cohort.nextSeatPrice;

  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-8 pt-6 sm:pb-10">
          <Link
            href="/classes"
            className="flex min-h-11 w-fit items-center gap-1.5 text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
          >
            <ArrowLeft aria-hidden weight="bold" className="size-4" />
            All group classes
          </Link>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-ballpoint-soft px-3 py-1 text-small font-semibold text-ballpoint">
            <UsersThree aria-hidden weight="bold" className="size-4" />
            Group class · {cohort.courseName}
          </p>
          <h1 className="mt-3 max-w-[22ch] text-[2rem] font-bold text-balance motion-safe:animate-[reveal-up_600ms_var(--ease-out)_both] sm:text-[2.75rem]">
            {cohort.title}
          </h1>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-muted">
            <li className="flex items-center gap-1.5">
              <CalendarBlank aria-hidden className="size-5 text-ballpoint" />
              {dhakaDateLabel(cohort.startAt)}
            </li>
            <li className="flex items-center gap-1.5">
              <Clock aria-hidden className="size-5 text-ballpoint" />
              {dhakaTimeLabel(cohort.startAt)} · {cohort.durationMinutes} min (Dhaka)
            </li>
            <li className="flex items-center gap-1.5">
              <VideoCamera aria-hidden className="size-5 text-ballpoint" />
              Google Meet
            </li>
          </ul>
        </div>
      </section>

      <div className="container-page grid gap-6 py-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        {/* The seat card: first on phones, sticky on the right on desktop. */}
        <aside className="lg:sticky lg:top-24 lg:order-2" aria-label="Your seat">
          <div className="rounded-[1.25rem] border border-rule bg-paper p-5 shadow-lift">
            <div className="flex items-baseline justify-between gap-3">
              <Price amount={priceShown} per="seat" className="text-[2rem]" />
              <span className="text-small text-muted">
                {seat || full || cancelled ? "base seat price" : "your price, fixed when you join"}
              </span>
            </div>
            <SeatMeter className="mt-4" capacity={cohort.capacity} taken={taken} showLabel={false} />
            <p className="mt-2 text-small font-semibold">
              {cancelled ? "Cancelled" : seatsLabel(cohort.seats.left, cohort.capacity)}
            </p>
            <div className="mt-4">{action}</div>
            <p className="mt-3 flex items-start gap-2 text-small text-muted">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-ballpoint" />
              Runs only if {cohort.minSeats} students have paid a day before. Otherwise everyone is refunded in full.
            </p>
          </div>
        </aside>

        <div className="space-y-6 lg:order-1">
          {cohort.description ? (
            <section className="reveal">
              <h2 className="text-title font-bold">What the class covers</h2>
              <p className="mt-2 whitespace-pre-line leading-7 text-ink">{cohort.description}</p>
            </section>
          ) : null}

          <section className="reveal rounded-[1.25rem] border border-rule p-5" aria-labelledby="tutor-heading">
            <h2 id="tutor-heading" className="text-small font-bold uppercase tracking-[0.12em] text-muted">
              Your tutor
            </h2>
            <div className="mt-3 flex items-center gap-3">
              {cohort.tutor.photoUrl ? (
                <img
                  src={cohort.tutor.photoUrl}
                  alt={`${cohort.tutor.name}'s profile photo`}
                  className="size-14 shrink-0 rounded-card object-cover"
                />
              ) : (
                <span aria-hidden className="size-14 shrink-0 rounded-card bg-linear-135 from-ballpoint-soft to-ballpoint/45" />
              )}
              <div className="min-w-0">
                <p className="font-display text-title font-bold">{cohort.tutor.name}</p>
                {cohort.tutor.university ? (
                  <p className="text-small text-muted">{cohort.tutor.university}</p>
                ) : null}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Stamp>Uni email checked</Stamp>
              <Link
                href={`/tutors/${cohort.tutor.slug}`}
                className="inline-flex min-h-11 items-center text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
              >
                View profile and reviews →
              </Link>
            </div>
          </section>

          <section className="reveal rounded-[1.25rem] bg-panel p-5" aria-labelledby="how-heading">
            <h2 id="how-heading" className="text-title font-bold">
              How group classes work
            </h2>
            <ol className="mt-3 space-y-3">
              {[
                "Everyone joins the same Google Meet. The link appears on your booking once your payment is confirmed.",
                `The first ${cohort.minSeats} seats cost ৳${cohort.seatPrice}${
                  cohort.seatPriceStep > 0
                    ? `, and each seat after that costs ৳${cohort.seatPriceStep} more. Your price is fixed when you take the seat`
                    : ""
                }.`,
                "If you can't join, there's no refund once the class has run. If the tutor doesn't show, you get a full refund or a new time.",
                `The class runs only if at least ${cohort.minSeats} students have paid a day before. If not, we cancel it and refund you in full.`,
              ].map((text, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-paper font-display text-small font-bold text-ballpoint">
                    {i + 1}
                  </span>
                  <span className="text-ink">{text}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-small text-muted">
              Your seat follows the normal{" "}
              <Link href="/policies/refund" className="font-semibold text-ballpoint hover:text-ballpoint-dark">
                refund policy
              </Link>{" "}
              if you cancel yourself.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
