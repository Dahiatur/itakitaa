-- D084: approved tutors' profile changes wait for admin review. Additive only.

-- CreateEnum
CREATE TYPE "TutorEditStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REPLACED');

-- CreateTable
CREATE TABLE "TutorProfileEdit" (
    "id" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "status" "TutorEditStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TutorProfileEdit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TutorProfileEdit_tutorId_createdAt_idx" ON "TutorProfileEdit"("tutorId", "createdAt");

-- CreateIndex
CREATE INDEX "TutorProfileEdit_status_idx" ON "TutorProfileEdit"("status");

-- At most one change waiting per tutor.
CREATE UNIQUE INDEX "TutorProfileEdit_one_pending_key" ON "TutorProfileEdit"("tutorId") WHERE "status" = 'PENDING';

-- AddForeignKey
ALTER TABLE "TutorProfileEdit" ADD CONSTRAINT "TutorProfileEdit_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "TutorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
