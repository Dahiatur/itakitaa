import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

describeWithDatabase("database integration", () => {
  let prisma: PrismaClient | null = null;

  beforeAll(() => {
    prisma = new PrismaClient({
      datasources: { db: { url: testDatabaseUrl } },
    });
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
  });

  function db(): PrismaClient {
    if (!prisma) throw new Error("Test database client was not initialized.");
    return prisma;
  }

  it("connects and can read the User table", async () => {
    const count = await db().user.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  it("defines the active-booking partial unique index", async () => {
    const rows = await db().$queryRaw<Array<{ indexdef: string }>>`
      SELECT indexdef FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname = 'Booking_active_tutor_start_key'
    `;

    expect(rows).toHaveLength(1);
    const definition = rows[0].indexdef;
    expect(definition).toContain("UNIQUE INDEX");
    expect(definition).toContain("tutorId");
    expect(definition).toContain("startAt");
    expect(definition).toContain("PENDING_PAYMENT");
    expect(definition).toContain("PAYMENT_SUBMITTED");
    expect(definition).toContain("CONFIRMED");
    expect(definition).toContain("COMPLETION_PENDING");
    expect(definition).toContain("DISPUTED");
  });
});
