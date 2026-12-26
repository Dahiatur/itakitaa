import "dotenv/config";
import { randomUUID } from "crypto";
import { strToU8, zipSync } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type BookingStatus } from "@prisma/client";
import { buildMaterialKey } from "@/lib/materials";
import {
  confirmMaterialUpload,
  createMaterialUpload,
  getMaterialForDownload,
  listMaterials,
  releaseHeldMaterial,
  removeMaterial,
} from "@/server/services/materials-service";
import { writeLocalMaterial } from "@/server/storage/materials";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function docx(body: string, links: string[] = []) {
  return zipSync({
    "word/document.xml": strToU8(`<w:document><w:p><w:t>${body}</w:t></w:p></w:document>`),
    "word/_rels/document.xml.rels": strToU8(
      `<Relationships>${links
        .map((link, i) => `<Relationship Id="r${i}" Target="${link}" TargetMode="External"/>`)
        .join("")}</Relationships>`,
    ),
  });
}

describeWithDatabase("class materials (D067)", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  const userIds: string[] = [];
  const bookingIds: string[] = [];
  let student = { id: "", role: "STUDENT" };
  let stranger = { id: "", role: "STUDENT" };
  let tutor = { id: "", role: "TUTOR" };
  let tutorProfileId = "";
  let sequence = 0;

  async function seedUser(key: string, role: "STUDENT" | "TUTOR") {
    const user = await prisma.user.create({
      data: {
        email: `mat-${key}-${suffix}@example.test`,
        passwordHash: "not-used",
        name: `Mat ${key} ${suffix}`,
        role,
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return { id: user.id, role };
  }

  async function seedBooking(status: BookingStatus) {
    sequence += 1;
    const startAt = new Date(Date.now() + (48 + sequence * 3) * 3_600_000);
    const booking = await prisma.booking.create({
      data: {
        code: `ITK-MAT-${sequence}-${suffix.slice(0, 4).toUpperCase()}`,
        studentId: student.id,
        tutorId: tutorProfileId,
        courseName: "Calculus I",
        startAt,
        endAt: new Date(startAt.getTime() + 3_600_000),
        durationMinutes: 60,
        hourlyRate: 200,
        sessionFee: 200,
        status,
      },
    });
    bookingIds.push(booking.id);
    return booking;
  }

  async function upload(bookingId: string, data: Uint8Array, fileName = "Week 1 notes.docx") {
    const key = buildMaterialKey({ tutorUserId: tutor.id, id: randomUUID(), contentType: DOCX });
    await writeLocalMaterial(key, data);
    return confirmMaterialUpload({
      bookingId,
      userId: tutor.id,
      key,
      fileName,
      client: prisma,
    });
  }

  beforeAll(async () => {
    student = await seedUser("student", "STUDENT");
    stranger = await seedUser("stranger", "STUDENT");
    tutor = await seedUser("tutor", "TUTOR");
    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutor.id,
        slug: `mat-tutor-${suffix}`,
        bio: "A tutor for class material tests, with enough detail to look like a profile.",
        hourlyRate: 200,
        status: "APPROVED",
        approvedAt: new Date(),
      },
    });
    tutorProfileId = profile.id;
  }, 120_000);

  afterAll(async () => {
    await prisma.fraudFlag.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.emailLog.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.classMaterial.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.tutorProfile.deleteMany({ where: { id: tutorProfileId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  }, 120_000);

  it("only lets the tutor of a confirmed booking start an upload", async () => {
    const pending = await seedBooking("PENDING_PAYMENT");
    const confirmed = await seedBooking("CONFIRMED");
    const start = (bookingId: string, userId: string) =>
      createMaterialUpload({
        bookingId,
        userId,
        fileName: "notes.pdf",
        contentType: "application/pdf",
        size: 1000,
        client: prisma,
      });

    await expect(start(confirmed.id, student.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(start(pending.id, tutor.id)).rejects.toMatchObject({ code: "MATERIALS_CLOSED" });
    const ticket = await start(confirmed.id, tutor.id);
    expect(ticket.key).toMatch(new RegExp(`^class-materials/${tutor.id}/.+\\.pdf$`));
  });

  it("saves a clean file, emails the student, and shows it only to the people in the booking", async () => {
    const booking = await seedBooking("CONFIRMED");
    const material = await upload(booking.id, docx("Limits and continuity"));
    expect(material.scanSummary).toBe("Scanned: nothing found");

    const seen = await listMaterials(booking.id, student, prisma);
    expect(seen.rows.map((row) => row.id)).toEqual([material.id]);
    expect(seen.canUpload).toBe(false);

    await expect(
      listMaterials(booking.id, stranger, prisma),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });
    await expect(
      getMaterialForDownload({ bookingId: booking.id, materialId: material.id, user: stranger, client: prisma }),
    ).rejects.toMatchObject({ code: "MATERIAL_NOT_FOUND" });

    const email = await prisma.emailLog.findFirst({
      where: { bookingId: booking.id, type: "MATERIALS_ADDED" },
    });
    expect(email?.userId).toBe(student.id);

    await removeMaterial({ bookingId: booking.id, materialId: material.id, userId: tutor.id, client: prisma });
    expect((await listMaterials(booking.id, student, prisma)).rows).toEqual([]);
    expect((await listMaterials(booking.id, { id: "admin", role: "ADMIN" }, prisma)).rows).toHaveLength(1);
  });

  it("quietly holds a file with a phone number in its name", async () => {
    const booking = await seedBooking("CONFIRMED");
    const held = await upload(booking.id, docx("Limits"), "Call 01712-345678.docx");
    expect(held.heldAt).not.toBeNull();
    expect((await listMaterials(booking.id, student, prisma)).rows).toEqual([]);
    const flags = await prisma.fraudFlag.findMany({ where: { materialId: held.id } });
    expect(flags.map((flag) => flag.type)).toEqual(["PHONE_NUMBER"]);
  });

  it("quietly holds a file with a phone number and flags one with an outside link", async () => {
    const booking = await seedBooking("CONFIRMED");
    const held = await upload(booking.id, docx("Call me on 01712-345678"));
    expect(held.heldAt).not.toBeNull();
    // The tutor sees it as shared; the student doesn't see it or get an email.
    expect((await listMaterials(booking.id, tutor, prisma)).rows.map((row) => row.id)).toEqual([held.id]);
    expect((await listMaterials(booking.id, student, prisma)).rows).toEqual([]);
    await expect(
      getMaterialForDownload({ bookingId: booking.id, materialId: held.id, user: student, client: prisma }),
    ).rejects.toMatchObject({ code: "MATERIAL_NOT_FOUND" });
    expect(
      await prisma.emailLog.count({ where: { bookingId: booking.id, type: "MATERIALS_ADDED" } }),
    ).toBe(0);
    const heldFlags = await prisma.fraudFlag.findMany({ where: { materialId: held.id } });
    expect(heldFlags.map((flag) => flag.type)).toEqual(["PHONE_NUMBER"]);

    expect(await releaseHeldMaterial(held.id, booking.id, new Date(), prisma)).toBe(true);
    expect((await listMaterials(booking.id, student, prisma)).rows.map((row) => row.id)).toEqual([held.id]);
    expect(
      await prisma.emailLog.count({ where: { bookingId: booking.id, type: "MATERIALS_ADDED" } }),
    ).toBe(1);

    const linked = await upload(booking.id, docx("Notes", ["https://t.me/rafi"]));
    const flags = await prisma.fraudFlag.findMany({ where: { materialId: linked.id } });
    expect(flags.map((flag) => flag.type).sort()).toEqual(["LINK", "SOCIAL_APP"]);
  });
});
