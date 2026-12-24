import type { Metadata } from "next";
import {
  ButtonLink,
  EmptyState,
  Highlight,
  Illustration,
} from "@/components/kit";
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
  description:
    "Small group classes led by verified university seniors. Pay for one seat with bKash; early seats cost less.",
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
        <div className="container-page grid items-center gap-6 pb-8 pt-8 sm:pb-12 sm:pt-12 md:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            <p className="font-semibold text-ballpoint">Group classes</p>
            <h1 className="mt-2 max-w-[18ch] text-display font-bold text-balance">
              Exam coming? Learn it together,{" "}
              <Highlight swipe>pay less.</Highlight>
            </h1>
            <p className="mt-4 max-w-xl text-muted">
              Small classes led by a verified senior, usually scheduled before
              exams. The first {COHORT_RULES.baseSeats} seats cost the least. If
              fewer than {COHORT_RULES.baseSeats} students have paid a day
              before the class, it is cancelled and everyone receives a full
              refund.
            </p>
          </div>
          <Illustration
            name="group-class"
            priority
            className="mx-auto w-full max-w-xs md:max-w-none"
          />
        </div>
      </section>

      <div className="container-page py-8">
        {failed ? (
          <div className="error-box">
            We couldn&apos;t load classes right now. Please refresh in a moment.
          </div>
        ) : cohorts.length === 0 ? (
          <EmptyState
            illustration="exam-crunch"
            title="No group classes are open right now"
            action={
              <ButtonLink href="/search">Book a one-on-one session</ButtonLink>
            }
          >
            Tutors usually publish classes a week or two before exams. Please
            check back soon, or book a one-on-one session in the meantime.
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
