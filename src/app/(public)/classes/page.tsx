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
  description: "Small group classes with a senior who already passed the course. Pay for one seat with bKash, and the earlier you join, the less you pay.",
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
            A senior runs one session for a small group, usually right before exams. The
            first {COHORT_RULES.baseSeats} seats are the cheapest, so grab one early. If fewer
            than {COHORT_RULES.baseSeats} people have paid a day before, the class is off and
            you get your money back.
          </p>
        </div>
      </section>

      <div className="container-page py-8">
        {failed ? (
          <div className="error-box">
            Classes didn&apos;t load. Give it a moment and refresh.
          </div>
        ) : cohorts.length === 0 ? (
          <EmptyState
            title="No classes open right now"
            action={<ButtonLink href="/search">Book a 1-on-1 session</ButtonLink>}
          >
            Tutors usually add them a week or two before exams, so check back soon.
            Or book someone 1-on-1 in the meantime.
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
