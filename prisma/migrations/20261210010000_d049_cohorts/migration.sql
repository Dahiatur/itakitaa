-- AlterEnum
ALTER TYPE "EmailType" ADD VALUE 'BOOKING_RESCHEDULED';

-- CreateEnum
CREATE TYPE "CohortStatus" AS ENUM ('OPEN', 'CANCELLED');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "cohortId" TEXT,
ADD COLUMN     "commissionPercent" INTEGER NOT NULL DEFAULT 15;

-- CreateTable
CREATE TABLE "Cohort" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "courseId" TEXT,
    "courseName" TEXT NOT NULL,
    "university" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startAt" TIMESTAMPTZ(3) NOT NULL,
    "endAt" TIMESTAMPTZ(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "seatPrice" INTEGER NOT NULL,
    "seatPriceStep" INTEGER NOT NULL DEFAULT 0,
    "capacity" INTEGER NOT NULL,
    "minSeats" INTEGER NOT NULL,
    "commissionPercent" INTEGER NOT NULL,
    "status" "CohortStatus" NOT NULL DEFAULT 'OPEN',
    "cancelledAt" TIMESTAMPTZ(3),
    "cancelledById" TEXT,
    "cancellationNote" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Cohort_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Cohort_code_key" ON "Cohort"("code");

-- CreateIndex
CREATE INDEX "Cohort_status_startAt_idx" ON "Cohort"("status", "startAt");

-- CreateIndex
CREATE INDEX "Cohort_tutorId_startAt_idx" ON "Cohort"("tutorId", "startAt");

-- CreateIndex
CREATE INDEX "Booking_cohortId_status_idx" ON "Booking"("cohortId", "status");

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "Cohort"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cohort" ADD CONSTRAINT "Cohort_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "TutorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cohort" ADD CONSTRAINT "Cohort_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "TutorCourse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Custom constraints (not expressible in the Prisma schema)

-- A 1-on-1 booking still reserves the tutor's start time exactly once. Cohort
-- seats share one start time, so they are excluded here and capped by the
-- seat-claim transaction instead (D049).
DROP INDEX "Booking_active_tutor_start_key";
CREATE UNIQUE INDEX "Booking_active_tutor_start_key"
ON "Booking" ("tutorId", "startAt")
WHERE "cohortId" IS NULL AND "status" IN (
  'PENDING_PAYMENT', 'PAYMENT_SUBMITTED', 'CONFIRMED',
  'COMPLETION_PENDING', 'DISPUTED'
);

-- One active seat per student per cohort.
CREATE UNIQUE INDEX "Booking_active_cohort_student_key"
ON "Booking" ("cohortId", "studentId")
WHERE "cohortId" IS NOT NULL AND "status" IN (
  'PENDING_PAYMENT', 'PAYMENT_SUBMITTED', 'CONFIRMED',
  'COMPLETION_PENDING', 'DISPUTED'
);

ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_commission_range"
  CHECK ("commissionPercent" BETWEEN 0 AND 100);

ALTER TABLE "Cohort"
  ADD CONSTRAINT "Cohort_capacity_range"
  CHECK ("capacity" BETWEEN 2 AND 50 AND "minSeats" BETWEEN 1 AND "capacity");

ALTER TABLE "Cohort"
  ADD CONSTRAINT "Cohort_price_positive"
  CHECK ("seatPrice" > 0 AND "seatPriceStep" >= 0);

ALTER TABLE "Cohort"
  ADD CONSTRAINT "Cohort_commission_range"
  CHECK ("commissionPercent" BETWEEN 0 AND 100);

ALTER TABLE "Cohort"
  ADD CONSTRAINT "Cohort_time_order"
  CHECK ("endAt" > "startAt");
