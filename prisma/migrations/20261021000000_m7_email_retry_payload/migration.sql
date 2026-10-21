-- Store the rendered message so failed sends can be retried without
-- reconstructing one-time links or other context.
ALTER TABLE "EmailLog" ADD COLUMN "subject" TEXT;
ALTER TABLE "EmailLog" ADD COLUMN "html" TEXT;
ALTER TABLE "EmailLog" ADD COLUMN "text" TEXT;
