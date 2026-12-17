-- CreateEnum
CREATE TYPE "MaterialStatus" AS ENUM ('ACTIVE', 'REMOVED');

-- AlterEnum
ALTER TYPE "EmailType" ADD VALUE 'MATERIALS_ADDED';

-- AlterTable
ALTER TABLE "FraudFlag" ADD COLUMN     "materialId" TEXT;

-- CreateTable
CREATE TABLE "ClassMaterial" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT,
    "cohortId" TEXT,
    "tutorId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "scanSummary" TEXT NOT NULL,
    "status" "MaterialStatus" NOT NULL DEFAULT 'ACTIVE',
    "removedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassMaterial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClassMaterial_key_key" ON "ClassMaterial"("key");

-- CreateIndex
CREATE INDEX "ClassMaterial_bookingId_status_createdAt_idx" ON "ClassMaterial"("bookingId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ClassMaterial_cohortId_status_createdAt_idx" ON "ClassMaterial"("cohortId", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "FraudFlag" ADD CONSTRAINT "FraudFlag_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "ClassMaterial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassMaterial" ADD CONSTRAINT "ClassMaterial_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassMaterial" ADD CONSTRAINT "ClassMaterial_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "Cohort"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassMaterial" ADD CONSTRAINT "ClassMaterial_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "TutorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassMaterial" ADD CONSTRAINT "ClassMaterial_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

