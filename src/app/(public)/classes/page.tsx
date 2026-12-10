import type { Metadata } from "next";
import Link from "next/link";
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
  description: `Small group classes of up to ${COHORT_RULES.maxCapacity} students, run by verified university tutors. Pay per seat with bKash.`,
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
    <div className="container-page py-8 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <span className="pill bg-brand-soft text-brand-dark">Group classes</span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
          Learn together, pay less
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Small classes of {COHORT_RULES.minCapacity}–{COHORT_RULES.maxCapacity}{" "}
          students with a verified tutor, usually before an exam. You pay for
          one seat. If a class doesn&apos;t reach {COHORT_RULES.minSeatsToRun}{" "}
          students a day before it starts, we cancel it and refund you in full.
        </p>

        <div className="mt-6 space-y-3">
          {failed ? (
            <div className="error-box">
              We couldn&apos;t load classes just now. Please refresh in a moment.
            </div>
          ) : cohorts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-cream px-4 py-5 text-sm leading-6 text-muted">
              <p className="font-semibold text-ink">No group classes are open right now.</p>
              <p className="mt-1">
                Tutors add classes ahead of exams. In the meantime you can{" "}
                <Link href="/search" className="font-semibold text-brand hover:text-brand-dark">
                  book a 1-on-1 session
                </Link>
                .
              </p>
            </div>
          ) : (
            cohorts.map((cohort) => (
              <CohortSummaryCard key={cohort.id} cohort={cohort} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
