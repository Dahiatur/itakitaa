-- CreateEnum
CREATE TYPE "PayoutTransferStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EmailType" ADD VALUE 'PAYOUT_NUMBER_CONFIRM';
ALTER TYPE "EmailType" ADD VALUE 'PAYOUT_NUMBER_CHANGED';
ALTER TYPE "EmailType" ADD VALUE 'PAYOUT_NUMBER_MISSING';
ALTER TYPE "EmailType" ADD VALUE 'PAYOUT_BATCH_SENT';

-- AlterTable
ALTER TABLE "Payout" ADD COLUMN     "transferId" TEXT;

-- AlterTable
ALTER TABLE "TutorProfile" ADD COLUMN     "payoutAccountName" TEXT,
ADD COLUMN     "payoutChangedAt" TIMESTAMPTZ(3),
ADD COLUMN     "payoutCheckedAt" TIMESTAMPTZ(3),
ADD COLUMN     "payoutConfirmedAt" TIMESTAMPTZ(3),
ADD COLUMN     "payoutNumber" TEXT;

-- CreateTable
CREATE TABLE "PayoutBatch" (
    "id" TEXT NOT NULL,
    "cutoffAt" TIMESTAMPTZ(3) NOT NULL,
    "createdById" TEXT,
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayoutBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayoutTransfer" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "payoutCount" INTEGER NOT NULL,
    "toNumber" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "needsNameCheck" BOOLEAN NOT NULL DEFAULT false,
    "status" "PayoutTransferStatus" NOT NULL DEFAULT 'PENDING',
    "trxId" TEXT,
    "sentAt" TIMESTAMPTZ(3),
    "sentById" TEXT,
    "failureReason" TEXT,
    "failedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PayoutTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayoutAccountChange" (
    "id" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "oldNumber" TEXT,
    "newNumber" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "confirmedAt" TIMESTAMPTZ(3),
    "cancelledAt" TIMESTAMPTZ(3),
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayoutAccountChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PayoutBatch_cutoffAt_key" ON "PayoutBatch"("cutoffAt");

-- CreateIndex
CREATE INDEX "PayoutBatch_createdAt_idx" ON "PayoutBatch"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PayoutTransfer_trxId_key" ON "PayoutTransfer"("trxId");

-- CreateIndex
CREATE INDEX "PayoutTransfer_status_idx" ON "PayoutTransfer"("status");

-- CreateIndex
CREATE INDEX "PayoutTransfer_tutorId_createdAt_idx" ON "PayoutTransfer"("tutorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PayoutTransfer_batchId_tutorId_key" ON "PayoutTransfer"("batchId", "tutorId");

-- CreateIndex
CREATE UNIQUE INDEX "PayoutAccountChange_tokenHash_key" ON "PayoutAccountChange"("tokenHash");

-- CreateIndex
CREATE INDEX "PayoutAccountChange_tutorId_createdAt_idx" ON "PayoutAccountChange"("tutorId", "createdAt");

-- CreateIndex
CREATE INDEX "Payout_transferId_idx" ON "Payout"("transferId");

-- AddForeignKey
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "PayoutTransfer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutTransfer" ADD CONSTRAINT "PayoutTransfer_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "PayoutBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutTransfer" ADD CONSTRAINT "PayoutTransfer_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "TutorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutAccountChange" ADD CONSTRAINT "PayoutAccountChange_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "TutorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
