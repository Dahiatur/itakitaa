-- D093: the notification bell. Additive only.
-- The default also fills existing rows, so nobody starts with a backlog badge.
ALTER TABLE "User" ADD COLUMN "notificationsSeenAt" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX "EmailLog_userId_createdAt_idx" ON "EmailLog"("userId", "createdAt");
