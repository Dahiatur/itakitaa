import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminSettingsForm } from "@/components/admin/AdminSettingsForm";
import { COHORT_RULES } from "@/config/cohorts";
import { getCurrentUser } from "@/lib/current-user";
import { getCohortMaxSeats } from "@/server/services/settings-service";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/settings");
  if (user.role !== "ADMIN") notFound();

  const maxSeats = await getCohortMaxSeats();

  return (
    <div className="mx-auto max-w-2xl">
      <span className="pill bg-brand-soft text-brand-dark">Admin</span>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Settings</h1>
      <p className="mt-1 text-sm leading-6 text-muted">
        Platform settings the team can change without a code release. Every
        change is written to the audit log.
      </p>

      <section className="card mt-6 p-5 sm:p-6">
        <h2 className="text-base font-bold">Group classes</h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          A class needs at least {COHORT_RULES.baseSeats} paid students to run.
          The first {COHORT_RULES.baseSeats} seats cost the tutor&apos;s base
          price, and each seat after that costs {COHORT_RULES.priceStepPercent}%
          of the base price more.
        </p>
        <div className="mt-4">
          <AdminSettingsForm
            maxSeats={maxSeats}
            floor={COHORT_RULES.maxSeatsFloor}
            ceiling={COHORT_RULES.maxSeatsCeiling}
          />
        </div>
      </section>
    </div>
  );
}
