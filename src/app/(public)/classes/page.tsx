import type { Metadata } from "next";
import { ButtonLink, EmptyState, Highlight } from "@/components/kit";
import { CohortSummaryCard } from "@/components/cohorts/CohortSummaryCard";
import { COHORT_RULES } from "@/config/cohorts";
import { logger } from "@/lib/logger";
import {
  listOpenCohorts,
  type PublicCohort,
} from "@/server/services/cohort-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Group classes",
  description: "Small group classes run by verified university tutors. Pay for one seat with bKash; early seats cost less.",
};

export default async function ClassesPage() {
  let cohorts: PublicCohort[] = [];
  let failed = false;
  try {
    cohorts = await listOpenCohorts();
  } catch (error) {
    logger.error("Could not load group classes", error);
    failed = true;
  }

  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-8 pt-8 sm:pb-12 sm:pt-12">
          <p className="font-semibold text-ballpoint">Group classes</p>
          <h1 className="mt-2 max-w-[18ch] text-display font-bold text-balance">
            Exam coming? Learn it together, <Highlight swipe>pay less.</Highlight>
          </h1>
          <p className="mt-4 max-w-xl text-muted">
            Small classes with a verified senior, usually right before an exam. You pay for one
            seat, and the first {COHORT_RULES.baseSeats} seats cost the least. If fewer than{" "}
            {COHORT_RULES.baseSeats} students have paid a day before, we cancel and refund you
            in full.
          </p>
        </div>
      </section>

      <div className="container-page py-8">
        {failed ? (
          <div className="error-box">
            We couldn&apos;t load classes just now. Please refresh in a moment.
          </div>
        ) : cohorts.length === 0 ? (
          <EmptyState
            title="No group classes are open right now"
            action={<ButtonLink href="/search">Book a 1-on-1 session</ButtonLink>}
          >
            Tutors add classes ahead of exams. Check back soon, or learn 1-on-1 in the
            meantime.
          </EmptyState>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {cohorts.map((cohort) => (
              <li key={cohort.id} className="min-w-0">
                <CohortSummaryCard cohort={cohort} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
