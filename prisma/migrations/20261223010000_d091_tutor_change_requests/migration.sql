-- D091: admins ask a tutor to change specific profile sections. Additive only.

-- CreateEnum
CREATE TYPE "TutorChangeResolution" AS ENUM ('ANSWERED', 'REPLACED', 'CANCELLED');

-- CreateTable
CREATE TABLE "TutorChangeRequest" (
    "id" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "message" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ(3),
    "resolution" "TutorChangeResolution",

    CONSTRAINT "TutorChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TutorChangeRequest_tutorId_createdAt_idx" ON "TutorChangeRequest"("tutorId", "createdAt");

-- At most one open request per tutor.
CREATE UNIQUE INDEX "TutorChangeRequest_one_open_key" ON "TutorChangeRequest"("tutorId") WHERE "resolvedAt" IS NULL;

-- AddForeignKey
ALTER TABLE "TutorChangeRequest" ADD CONSTRAINT "TutorChangeRequest_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "TutorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
