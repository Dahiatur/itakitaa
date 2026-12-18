-- D069 session notes and parent updates, D070 referral codes. Additive only.

-- CreateEnum
CREATE TYPE "DiscountSource" AS ENUM ('REFERRAL_WELCOME', 'REFERRAL_REWARD');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('PENDING', 'QUALIFIED', 'ON_HOLD', 'VOID');

-- AlterEnum
ALTER TYPE "EmailType" ADD VALUE 'SESSION_NOTES';
ALTER TYPE "EmailType" ADD VALUE 'PARENT_CONFIRM';
ALTER TYPE "EmailType" ADD VALUE 'REFERRAL_REWARD';

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "discountAmount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "discountSource" "DiscountSource",
ADD COLUMN     "referralId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "parentConfirmedAt" TIMESTAMPTZ(3),
ADD COLUMN     "parentEmail" TEXT,
ADD COLUMN     "parentInvitedAt" TIMESTAMPTZ(3),
ADD COLUMN     "parentName" TEXT,
ADD COLUMN     "referralCode" TEXT;

-- CreateTable
CREATE TABLE "SessionNote" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "topics" TEXT NOT NULL,
    "progress" TEXT,
    "homework" TEXT,
    "nextSteps" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SessionNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Referral" (
    "id" TEXT NOT NULL,
    "referrerId" TEXT NOT NULL,
    "refereeId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "status" "ReferralStatus" NOT NULL DEFAULT 'PENDING',
    "friendDiscount" INTEGER NOT NULL,
    "referrerReward" INTEGER NOT NULL,
    "welcomeExpiresAt" TIMESTAMPTZ(3) NOT NULL,
    "welcomeBookingId" TEXT,
    "qualifyingBookingId" TEXT,
    "qualifiedAt" TIMESTAMPTZ(3),
    "rewardExpiresAt" TIMESTAMPTZ(3),
    "rewardBookingId" TEXT,
    "holdReason" TEXT,
    "reviewedById" TEXT,
    "voidedAt" TIMESTAMPTZ(3),
    "voidReason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Referral_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SessionNote_bookingId_key" ON "SessionNote"("bookingId");

-- CreateIndex
CREATE INDEX "SessionNote_studentId_createdAt_idx" ON "SessionNote"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "SessionNote_tutorId_createdAt_idx" ON "SessionNote"("tutorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_refereeId_key" ON "Referral"("refereeId");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_welcomeBookingId_key" ON "Referral"("welcomeBookingId");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_qualifyingBookingId_key" ON "Referral"("qualifyingBookingId");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_rewardBookingId_key" ON "Referral"("rewardBookingId");

-- CreateIndex
CREATE INDEX "Referral_referrerId_status_idx" ON "Referral"("referrerId", "status");

-- CreateIndex
CREATE INDEX "Referral_status_createdAt_idx" ON "Referral"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Booking_referralId_idx" ON "Booking"("referralId");

-- CreateIndex
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");

-- AddForeignKey
ALTER TABLE "SessionNote" ADD CONSTRAINT "SessionNote_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionNote" ADD CONSTRAINT "SessionNote_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "TutorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionNote" ADD CONSTRAINT "SessionNote_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_refereeId_fkey" FOREIGN KEY ("refereeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

