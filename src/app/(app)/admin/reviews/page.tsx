import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminReviewActions } from "@/components/admin/AdminReviewActions";
import { LOW_RATING_THRESHOLD, strikeTypeLabels } from "@/config/reviews";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { reviewerDisplayName } from "@/lib/reviews";
import {
  listActiveStrikes,
  type ActiveStrikeRow,
} from "@/server/services/moderation-queries";
import {
  getAdminReviewQueue,
  type AdminReviewRow,
} from "@/server/services/review-queries";

export const metadata: Metadata = {
  title: "Reviews and warnings",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function ReviewCard({ review }: { review: AdminReviewRow }) {
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            {review.rating} / 5{" "}
            <span className="font-normal text-muted">
              from {reviewerDisplayName(review.student.name)}
            </span>
          </p>
          <p className="mt-1 text-xs text-muted">
            {review.tutor.user.name} &middot; {review.booking.courseName} &middot;{" "}
            {dateTime.format(review.createdAt)}
          </p>
        </div>
        <span
          className={
            review.isHidden
              ? "pill bg-cream text-muted"
              : review.rating <= LOW_RATING_THRESHOLD
                ? "pill bg-accent-soft text-accent"
                : "pill bg-brand-soft text-brand-dark"
          }
        >
          {review.isHidden
            ? "hidden"
            : review.rating <= LOW_RATING_THRESHOLD
              ? "low rating"
              : "visible"}
        </span>
      </div>

      {review.comment ? (
        <p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm leading-6">
          {review.comment}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted">No written note.</p>
      )}

      {review.isHidden && review.hiddenReason ? (
        <p className="mt-2 rounded-xl border border-line bg-cream px-3 py-2 text-xs leading-5 text-muted">
          Hidden reason: {review.hiddenReason}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <Link
          href={`/admin/users/${review.tutor.userId}`}
          className="font-semibold text-brand hover:text-brand-dark"
        >
          Open {review.tutor.user.name}&apos;s account
        </Link>
        <Link
          href={`/admin/bookings/${review.booking.id}`}
          className="text-muted hover:text-ink"
        >
          {review.booking.code}
        </Link>
      </div>

      <AdminReviewActions
        reviewId={review.id}
        isHidden={review.isHidden}
      />
    </li>
  );
}

function StrikeCard({ strike }: { strike: ActiveStrikeRow }) {
  return (
    <li className="rounded-xl border border-line bg-cream/60 px-3 py-2.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          {strikeTypeLabels[strike.type as keyof typeof strikeTypeLabels] ??
            strike.type}
        </span>
        <span className="text-xs text-muted">
          {dateTime.format(strike.createdAt)}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">
        {strike.user.name} ({strike.user.role.toLowerCase()}) &middot;{" "}
        {strike.user.email}
      </p>
      <p className="mt-1 whitespace-pre-wrap wrap-break-word leading-6">
        {strike.reason}
      </p>
      <Link
        href={`/admin/users/${strike.user.id}`}
        className="mt-1 inline-block text-xs font-semibold text-brand hover:text-brand-dark"
      >
        Open account
      </Link>
    </li>
  );
}

export default async function AdminReviewsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/reviews");
  if (!adminCan(user, "safety.manage")) notFound();

  const [queue, strikes] = await Promise.all([
    getAdminReviewQueue(),
    listActiveStrikes(),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Reviews and warnings
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Low ratings are a prompt to read the context, not an automatic
            punishment. Hide a review only for a clear safety or privacy reason.
          </p>
        </div>
        <Link href="/admin" className="btn-secondary min-h-10 px-3 py-2 text-sm">
          Back to console
        </Link>
      </div>

      <div className="mt-5 rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
        Hiding a review removes it from the public profile immediately and
        recalculates the tutor&apos;s rating. The reason is kept in the audit log
        and shown to the student on their booking page.
      </div>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Low ratings</h2>
          <span className="pill bg-accent-soft text-accent">
            {queue.lowRatings.length}
          </span>
        </div>
        {queue.lowRatings.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            No visible ratings at {LOW_RATING_THRESHOLD} or below. Nice.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {queue.lowRatings.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Warnings and active strikes</h2>
          <span className="pill bg-cream text-muted">
            {strikes.length} active
          </span>
        </div>
        <p className="mt-1 text-sm leading-6 text-muted">
          Read the original context in the booking transcript before adding
          another strike. Warnings are sent from the account page.
        </p>
        {strikes.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            No active strikes. A tutor no-show creates one automatically.
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {strikes.map((strike) => (
              <StrikeCard key={strike.id} strike={strike} />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Hidden reviews</h2>
          <span className="pill bg-cream text-muted">
            {queue.hidden.length}
          </span>
        </div>
        {queue.hidden.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            Nothing is hidden. Hidden reviews stay in the database and can be
            made visible again.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {queue.hidden.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Recent reviews</h2>
          <span className="pill bg-cream text-muted">
            {queue.recent.length} shown
          </span>
        </div>
        {queue.recent.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            No reviews yet. Students are asked after a completed session.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {queue.recent.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
