import Link from "next/link";
import { CaretRight, CheckCircle, Circle, Clock } from "@phosphor-icons/react/dist/ssr";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { Avatar, RatingStars } from "@/components/kit";
import { shouldShowRating } from "@/lib/format";
import { getMediaUrl } from "@/server/storage";
import type { TutorPayoutSummary } from "@/server/services/payout-queries";
import type { TutorRatingSummary } from "@/server/services/review-queries";
import { Panel, PanelLink } from "./DashboardParts";

export type SetupStep = {
  key: string;
  label: string;
  detail: string;
  /** waiting = nothing for the tutor to do right now. */
  state: "done" | "todo" | "waiting";
  href: string;
};

/** What stands between a tutor and their first booking. */
export function SetupCard({ steps }: { steps: SetupStep[] }) {
  const done = steps.filter((step) => step.state === "done").length;
  return (
    <Panel
      id="setup-heading"
      title="Finish setting up"
      action={<span className="text-small text-muted">{done} of {steps.length} done</span>}
    >
      <ul className="divide-y divide-rule">
        {steps.map((step) => {
          const Icon = step.state === "done" ? CheckCircle : step.state === "waiting" ? Clock : Circle;
          return (
            <li key={step.key}>
              <Link
                href={step.href}
                className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-panel sm:px-5"
              >
                <Icon
                  aria-hidden
                  weight={step.state === "done" ? "fill" : "regular"}
                  className={`size-6 shrink-0 ${step.state === "todo" ? "text-muted" : "text-ballpoint"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {step.label}
                    <span className="sr-only">
                      {step.state === "done" ? " (done)" : step.state === "waiting" ? " (waiting)" : " (to do)"}
                    </span>
                  </span>
                  <span className="block text-small text-muted">{step.detail}</span>
                </span>
                <CaretRight aria-hidden className="size-4 shrink-0 text-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export function AccountCard({
  user,
}: {
  user: {
    name: string;
    email: string;
    phone: string | null;
    university: string | null;
    department: string | null;
    year: number | null;
    avatarKey: string | null;
    emailVerifiedAt: Date | null;
  };
}) {
  return (
    <Panel id="account-heading" title="Account">
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <Avatar
          name={user.name}
          photoUrl={getMediaUrl(user.avatarKey)}
          className="size-10 shrink-0 rounded-full text-small"
        />
        <div className="min-w-0">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="text-small text-muted">
            {user.emailVerifiedAt ? "Email verified" : "Email not verified"}
          </p>
        </div>
      </div>
      <dl className="space-y-3 px-4 py-4 text-small sm:px-5">
        <div>
          <dt className="text-muted">Email</dt>
          <dd className="break-all">{user.email}</dd>
        </div>
        <div>
          <dt className="text-muted">Phone</dt>
          <dd>{user.phone || "Not added"}</dd>
        </div>
        {user.university ? (
          <div>
            <dt className="text-muted">University</dt>
            <dd>{user.university}</dd>
          </div>
        ) : null}
        {user.department ? (
          <div>
            <dt className="text-muted">Department</dt>
            <dd>
              {user.department}
              {user.year ? `, year ${user.year}` : ""}
            </dd>
          </div>
        ) : null}
      </dl>
      <div className="border-t border-rule px-4 py-2 text-small sm:px-5">
        <SignOutButton />
      </div>
    </Panel>
  );
}

const payoutDay = new Intl.DateTimeFormat("en-BD", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Dhaka",
});

/** "Next payout: Sunday, ৳X for N classes" (D081). */
export function TutorPayoutCard({ summary }: { summary: TutorPayoutSummary }) {
  const amount = summary.waiting.amount + summary.inBatch.amount;
  const count = summary.waiting.count + summary.inBatch.count;
  return (
    <Panel
      id="payout-heading"
      title="Next payout"
      action={
<PanelLink href="/tutor/payouts">Payouts</PanelLink>
      }
    >
      <div className="px-4 py-4 sm:px-5">
        {amount === 0 ? (
          <p className="text-small text-muted">
            Nothing waiting. Payouts go out every Sunday for classes finished by Saturday night.
          </p>
        ) : (
          <>
            <p className="font-display text-[1.75rem] font-bold leading-none">৳{amount}</p>
            <p className="mt-1.5 text-small text-muted">
              {summary.inBatch.count > 0 && summary.waiting.count === 0
                ? `Being sent now, for ${count} class${count === 1 ? "" : "es"}.`
                : summary.inBatch.count > 0
                  ? `৳${summary.inBatch.amount} being sent now, ৳${summary.waiting.amount} on ${payoutDay.format(summary.nextPayoutDay)}.`
                  : `${payoutDay.format(summary.nextPayoutDay)}, for ${count} class${count === 1 ? "" : "es"}.`}
            </p>
            {summary.hold === "NUMBER_CHANGED" ? (
              <p className="mt-2 text-small text-margin-text">New number: payouts wait 72 hours.</p>
            ) : summary.hold ? (
              <p className="mt-2 text-small text-margin-text">On hold. See Payouts.</p>
            ) : null}
          </>
        )}
      </div>
    </Panel>
  );
}

export function InviteCard({ friendDiscount, reward }: { friendDiscount: number; reward: number }) {
  return (
    <section className="overflow-hidden rounded-card border border-rule bg-paper">
      <div className="bg-highlighter/60 px-4 py-4 sm:px-5">
        <h2 className="font-display text-title font-bold leading-tight">
          Give ৳{friendDiscount}, get ৳{reward}
        </h2>
        <p className="mt-1 text-small leading-6">
          Share your invite code. Your friend saves ৳{friendDiscount} on their
          first session, and you save ৳{reward} after they&apos;ve had it.
        </p>
      </div>
      <Link
        href="/account/invite"
        className="flex min-h-11 items-center justify-between px-4 text-small font-semibold text-ballpoint hover:bg-panel sm:px-5"
      >
        Get your invite code
        <CaretRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}

export function HelpCard() {
  return (
    <Panel id="help-heading" title="Help">
      <ul className="divide-y divide-rule text-small">
        {[
          { href: "/support", label: "Contact support" },
          { href: "/faq", label: "Frequently asked questions" },
          { href: "/policies/refund", label: "Refund policy" },
        ].map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex min-h-11 items-center justify-between px-4 hover:bg-panel sm:px-5"
            >
              {link.label}
              <CaretRight aria-hidden className="size-4 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const reviewDate = new Intl.DateTimeFormat("en-BD", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Dhaka",
});

/** A tutor's own rating and latest visible reviews (D071). */
export function TutorRatingCard({ summary }: { summary: TutorRatingSummary }) {
  const showAverage = shouldShowRating(summary.ratingCount);
  return (
    <Panel id="rating-heading" title="Your reviews">
      <div className="px-4 py-4 sm:px-5">
        {summary.ratingCount === 0 ? (
          <p className="text-small text-muted">
            No reviews yet. Students are asked to rate each session after it
            is complete.
          </p>
        ) : (
          <div className="flex items-end gap-3">
            {showAverage ? (
              <span className="font-display text-[2rem] font-bold leading-none">
                {summary.ratingAvg.toFixed(1)}
              </span>
            ) : null}
            <span className="pb-0.5 text-small text-muted">
              {showAverage ? <RatingStars value={summary.ratingAvg} size="size-3.5" /> : null}
              <span className="block">
                {summary.ratingCount} review{summary.ratingCount === 1 ? "" : "s"}
                {showAverage ? "" : " · your average shows publicly from 3"}
              </span>
            </span>
          </div>
        )}
      </div>
      {summary.latest.length > 0 ? (
        <ul className="divide-y divide-rule border-t border-rule">
          {summary.latest.map((review) => (
            <li key={review.id} className="px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <RatingStars value={review.rating} size="size-3.5" />
                <span className="text-small text-muted">
                  {reviewDate.format(review.createdAt)}
                </span>
              </div>
              {review.comment ? (
                <p className="mt-1 line-clamp-3 text-small leading-6">
                  {review.comment}
                </p>
              ) : null}
              <p className="mt-1 truncate text-small text-muted">
                {review.studentName} · {review.courseName}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
}
