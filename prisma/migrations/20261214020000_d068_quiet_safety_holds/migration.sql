-- D068: quiet safety. Held messages and files stay hidden from the other
-- side until an admin releases them. Additive only.
ALTER TABLE "Message" ADD COLUMN "heldAt" TIMESTAMPTZ(3);
ALTER TABLE "Message" ADD COLUMN "releasedAt" TIMESTAMPTZ(3);
ALTER TABLE "ClassMaterial" ADD COLUMN "heldAt" TIMESTAMPTZ(3);
ALTER TABLE "ClassMaterial" ADD COLUMN "releasedAt" TIMESTAMPTZ(3);

-- Messages already flagged for a phone number, email or link were masked on
-- read under D066. Hold them so the other person doesn't now see them in full.
UPDATE "Message" m
SET "heldAt" = m."createdAt"
WHERE m."heldAt" IS NULL
  AND EXISTS (
    SELECT 1 FROM "FraudFlag" f
    WHERE f."messageId" = m."id"
      AND f."type" IN ('PHONE_NUMBER', 'EMAIL', 'LINK')
  );
