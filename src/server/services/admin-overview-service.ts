import { cache } from "react";
import type { PrismaClient } from "@prisma/client";
import { COHORT_RULES } from "@/config/cohorts";
import { AUTO_RELEASE_HOURS } from "@/config/completion";
import { PAYMENT_REVIEW_HOURS } from "@/config/payments";
import { LOW_RATING_THRESHOLD } from "@/config/reviews";
import { prisma } from "@/lib/db";
import type { PlatformSettings } from "@/server/services/settings-service";

/**
 * Numbers for the admin panel's sidebar badges and overview (D059). One SQL
 * round trip: Supabase's pooler is far away, and every extra query adds
 * noticeable latency to every admin page.
 */

export type AdminQueueCounts = {
  pendingTutors: number;
  submittedPayments: number;
  overduePayments: number;
  oldestSubmittedAt: Date | null;
  pendingRefunds: number;
  pendingPayouts: number;
  openReports: number;
  openFlags: number;
  openDisputes: number;
  lowRatings: number;
  restrictedUsers: number;
  underFilledCohorts: number;
  /** Classes held by the class check (D074). */
  heldClasses: number;
};

type RawCounts = {
  pendingTutors: bigint;
  submittedPayments: bigint;
  overduePayments: bigint;
  oldestSubmittedAt: Date | null;
  pendingRefunds: bigint;
  pendingPayouts: bigint;
  openReports: bigint;
  openFlags: bigint;
  openDisputes: bigint;
  lowRatings: bigint;
  restrictedUsers: bigint;
  underFilledCohorts: bigint;
  heldClasses: bigint;
};

export async function readAdminQueueCounts(
  client: PrismaClient = prisma,
): Promise<AdminQueueCounts> {
  const [row] = await client.$queryRaw<RawCounts[]>`
    SELECT
      (SELECT COUNT(*) FROM "TutorProfile" t WHERE t."status" = 'PENDING_REVIEW'
        OR (t."status" = 'APPROVED' AND EXISTS (
          SELECT 1 FROM "TutorProfileEdit" e WHERE e."tutorId" = t."id" AND e."status" = 'PENDING'))) AS "pendingTutors",
      (SELECT COUNT(*) FROM "Payment" WHERE "status" = 'SUBMITTED') AS "submittedPayments",
      (SELECT COUNT(*) FROM "Payment"
        WHERE "status" = 'SUBMITTED'
          AND "submittedAt" < NOW() - make_interval(hours => ${PAYMENT_REVIEW_HOURS}::int)) AS "overduePayments",
      (SELECT MIN("submittedAt") FROM "Payment" WHERE "status" = 'SUBMITTED') AS "oldestSubmittedAt",
      (SELECT COUNT(*) FROM "Refund" WHERE "status" = 'PENDING') AS "pendingRefunds",
      (SELECT COUNT(*) FROM "Payout" WHERE "status" = 'PENDING') AS "pendingPayouts",
      (SELECT COUNT(*) FROM "ChatReport" WHERE "status" IN ('OPEN', 'REVIEWING')) AS "openReports",
      (SELECT COUNT(*) FROM "FraudFlag" WHERE "status" = 'OPEN') AS "openFlags",
      (SELECT COUNT(*) FROM "Dispute" WHERE "status" = 'OPEN') AS "openDisputes",
      (SELECT COUNT(*) FROM "Review" WHERE "isHidden" = false AND "rating" <= ${LOW_RATING_THRESHOLD}) AS "lowRatings",
      (SELECT COUNT(*) FROM "User" WHERE "isBanned" = true OR ("suspendedUntil" IS NOT NULL AND "suspendedUntil" > NOW())) AS "restrictedUsers",
      (SELECT COUNT(*) FROM "Cohort" c
        WHERE c."status" = 'OPEN'
          AND c."startAt" > NOW()
          AND c."startAt" <= NOW() + make_interval(hours => ${COHORT_RULES.fillDeadlineHours}::int)
          AND (SELECT COUNT(*) FROM "Booking" b
                WHERE b."cohortId" = c."id"
                  AND b."status" IN ('PAYMENT_SUBMITTED', 'CONFIRMED', 'COMPLETION_PENDING', 'DISPUTED')
              ) < c."minSeats") AS "underFilledCohorts",
      (SELECT COUNT(*) FROM "Booking"
        WHERE "status" = 'COMPLETION_PENDING'
          AND "disputedAt" IS NULL
          AND "endAt" <= NOW() - make_interval(hours => ${AUTO_RELEASE_HOURS}::int)) AS "heldClasses"
  `;

  const n = (value: bigint | undefined) => Number(value ?? 0);
  return {
    pendingTutors: n(row?.pendingTutors),
    submittedPayments: n(row?.submittedPayments),
    overduePayments: n(row?.overduePayments),
    oldestSubmittedAt: row?.oldestSubmittedAt ?? null,
    pendingRefunds: n(row?.pendingRefunds),
    pendingPayouts: n(row?.pendingPayouts),
    openReports: n(row?.openReports),
    openFlags: n(row?.openFlags),
    openDisputes: n(row?.openDisputes),
    lowRatings: n(row?.lowRatings),
    restrictedUsers: n(row?.restrictedUsers),
    underFilledCohorts: n(row?.underFilledCohorts),
    heldClasses: n(row?.heldClasses),
  };
}

/** Shared by the admin layout and the overview page within one request. */
export const getAdminQueueCounts = cache(() => readAdminQueueCounts());

export type AdminAlert = {
  id: string;
  tone: "warning" | "info";
  title: string;
  detail: string;
  href: string;
  action: string;
};

/**
 * Things an admin must not miss, most urgent first. Pure so the rules are
 * tested without a database.
 */
export function adminHealthAlerts(input: {
  settings: Pick<PlatformSettings, "sampleContent" | "phoneVerification">;
  counts: Pick<AdminQueueCounts, "overduePayments" | "underFilledCohorts"> &
    Partial<Pick<AdminQueueCounts, "heldClasses">>;
  production: boolean;
  /** False when file storage isn't set up (D079). Defaults to true. */
  storageReady?: boolean;
}): AdminAlert[] {
  const alerts: AdminAlert[] = [];

  if (input.storageReady === false) {
    alerts.push({
      id: "storage-not-ready",
      tone: "warning",
      title: "File storage is not set up",
      detail: "Tutor photos and videos don't show, and uploads are paused, until Cloudflare R2 is connected.",
      href: "/admin/settings#launch",
      action: "See launch checks",
    });
  }

  if (input.counts.overduePayments > 0) {
    const n = input.counts.overduePayments;
    alerts.push({
      id: "overdue-payments",
      tone: "warning",
      title: `${n} ${n === 1 ? "payment is" : "payments are"} past the ${PAYMENT_REVIEW_HOURS}-hour review time`,
      detail: "Students are waiting to hear whether their booking is confirmed.",
      href: "/admin/payments",
      action: "Review payments",
    });
  }

  if (input.counts.underFilledCohorts > 0) {
    const n = input.counts.underFilledCohorts;
    alerts.push({
      id: "under-filled-cohorts",
      tone: "warning",
      title: `${n} group ${n === 1 ? "class starts" : "classes start"} within ${COHORT_RULES.fillDeadlineHours} hours below ${COHORT_RULES.baseSeats} seats`,
      detail: "Decide whether to cancel and refund, or move the class to a new time.",
      href: "/admin/cohorts",
      action: "Open group classes",
    });
  }

  if ((input.counts.heldClasses ?? 0) > 0) {
    const n = input.counts.heldClasses ?? 0;
    alerts.push({
      id: "held-classes",
      tone: "warning",
      title: `${n} ${n === 1 ? "class is" : "classes are"} waiting for a check before payout`,
      detail: "The tutor never clicked Join and the student hasn't answered. Ask the student, then release the payout or record a no-show.",
      href: "/admin/bookings?view=action",
      action: "Open bookings",
    });
  }

  if (input.settings.sampleContent && input.production) {
    alerts.push({
      id: "sample-content",
      tone: "warning",
      title: "Sample tutors and classes are showing on the live site",
      detail: "Real tutors and classes stay hidden while this is on. Turn it off before launch.",
      href: "/admin/settings#features",
      action: "Open settings",
    });
  }

  if (!input.settings.phoneVerification) {
    alerts.push({
      id: "phone-verification-off",
      tone: "info",
      title: "SMS login codes are off",
      detail: "Students sign in without confirming their phone. Turn this on once the SMS account is ready.",
      href: "/admin/settings#features",
      action: "Open settings",
    });
  }

  return alerts;
}
