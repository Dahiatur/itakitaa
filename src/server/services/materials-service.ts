import { randomUUID } from "crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { sendMaterialsAddedEmail } from "@/lib/email/materials-emails";
import { logger } from "@/lib/logger";
import {
  MATERIAL_BOOKING_STATUSES,
  MATERIALS_PER_SESSION,
  MATERIAL_MAX_BYTES,
  MATERIAL_TYPES,
  bookingAllowsMaterials,
  buildMaterialKey,
  cleanMaterialFileName,
  isOwnedMaterialKey,
  materialContentType,
  validateMaterial,
} from "@/lib/materials";
import { assertAccountActive } from "@/server/services/account-service";
import {
  looksLikeMaterial,
  materialHoldFlags,
  scanMaterial,
  scanSummary,
} from "@/server/materials/scan";
import {
  materialUploadTicket,
  readMaterialObject,
  type MaterialUploadTicket,
} from "@/server/storage/materials";

/**
 * Class materials (D067). A tutor shares files on a booking page; for a group
 * class the files belong to the class, so every seat holder sees them.
 */

type DbClient = PrismaClient;

const contextSelect = {
  id: true,
  code: true,
  status: true,
  courseName: true,
  cohortId: true,
  studentId: true,
  tutorId: true,
  tutor: { select: { userId: true, user: { select: { name: true } } } },
} satisfies Prisma.BookingSelect;

type MaterialContext = Prisma.BookingGetPayload<{ select: typeof contextSelect }>;

export type MaterialRole = "tutor" | "student" | "admin";

async function loadContext(
  bookingId: string,
  client: DbClient,
): Promise<MaterialContext> {
  const booking = await client.booking.findUnique({
    where: { id: bookingId },
    select: contextSelect,
  });
  if (!booking) {
    throw new ApiError("BOOKING_NOT_FOUND", "We couldn't find that booking.", 404);
  }
  return booking;
}

function roleFor(
  booking: MaterialContext,
  user: { id: string; role: string },
): MaterialRole | null {
  if (user.role === "ADMIN") return "admin";
  if (booking.tutor.userId === user.id) return "tutor";
  if (booking.studentId === user.id) return "student";
  return null;
}

function scopeWhere(booking: MaterialContext): Prisma.ClassMaterialWhereInput {
  return booking.cohortId
    ? { cohortId: booking.cohortId }
    : { bookingId: booking.id };
}

const materialSelect = {
  id: true,
  fileName: true,
  contentType: true,
  sizeBytes: true,
  scanSummary: true,
  status: true,
  createdAt: true,
  removedAt: true,
  heldAt: true,
  releasedAt: true,
} satisfies Prisma.ClassMaterialSelect;

export type MaterialRow = Prisma.ClassMaterialGetPayload<{
  select: typeof materialSelect;
}>;

export type MaterialDto = {
  id: string;
  fileName: string;
  kind: string;
  sizeBytes: number;
  createdAt: string;
};

export function toMaterialDto(row: MaterialRow): MaterialDto {
  return {
    id: row.id,
    fileName: row.fileName,
    kind: MATERIAL_TYPES[row.contentType]?.label ?? "File",
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * D068: a held file is shared as far as the tutor can tell, and invisible to
 * students until an admin releases it.
 */
const notHeld: Prisma.ClassMaterialWhereInput = {
  OR: [{ heldAt: null }, { releasedAt: { not: null } }],
};

function visibleTo(role: MaterialRole): Prisma.ClassMaterialWhereInput {
  if (role === "admin") return {};
  if (role === "tutor") return { status: "ACTIVE" };
  return { status: "ACTIVE", ...notHeld };
}

/** What a participant sees. Admins also see removed files and scan notes. */
export async function listMaterials(
  bookingId: string,
  user: { id: string; role: string },
  client: DbClient = prisma,
): Promise<{ role: MaterialRole; canUpload: boolean; rows: MaterialRow[] }> {
  const booking = await loadContext(bookingId, client);
  const role = roleFor(booking, user);
  if (!role) {
    throw new ApiError("BOOKING_NOT_FOUND", "We couldn't find that booking.", 404);
  }

  const visible = role === "admin" || bookingAllowsMaterials(booking.status);
  const rows = visible
    ? await client.classMaterial.findMany({
        where: {
          ...scopeWhere(booking),
          ...visibleTo(role),
        },
        select: materialSelect,
        orderBy: { createdAt: "desc" },
      })
    : [];

  return {
    role,
    canUpload: role === "tutor" && bookingAllowsMaterials(booking.status),
    rows,
  };
}

async function assertTutorCanUpload(
  booking: MaterialContext,
  userId: string,
  client: DbClient,
) {
  if (booking.tutor.userId !== userId) {
    throw new ApiError(
      "FORBIDDEN",
      "Only the tutor of this session can share materials.",
      403,
    );
  }
  await assertAccountActive(userId, {}, client);
  if (!bookingAllowsMaterials(booking.status)) {
    throw new ApiError(
      "MATERIALS_CLOSED",
      "You can share materials once the booking is paid and confirmed.",
      409,
    );
  }
  const count = await client.classMaterial.count({
    where: { ...scopeWhere(booking), status: "ACTIVE" },
  });
  if (count >= MATERIALS_PER_SESSION) {
    throw new ApiError(
      "MATERIALS_FULL",
      `A session can hold ${MATERIALS_PER_SESSION} files. Please remove one before adding another.`,
      409,
    );
  }
}

export async function createMaterialUpload(input: {
  bookingId: string;
  userId: string;
  fileName: string;
  contentType: string;
  size: number;
  client?: DbClient;
}): Promise<MaterialUploadTicket> {
  const client = input.client ?? prisma;
  const booking = await loadContext(input.bookingId, client);
  await assertTutorCanUpload(booking, input.userId, client);

  const problem = validateMaterial({
    type: input.contentType,
    name: input.fileName,
    size: input.size,
  });
  if (problem) throw new ApiError("INVALID_UPLOAD", problem, 400, { file: problem });

  const contentType = materialContentType({
    type: input.contentType,
    name: input.fileName,
  }) as string;

  return materialUploadTicket({
    key: buildMaterialKey({
      tutorUserId: input.userId,
      id: randomUUID(),
      contentType,
    }),
    contentType,
    size: input.size,
    localUploadUrl: `/api/bookings/${booking.id}/materials/local`,
  });
}

export async function confirmMaterialUpload(input: {
  bookingId: string;
  userId: string;
  key: string;
  fileName: string;
  now?: Date;
  client?: DbClient;
}): Promise<MaterialRow> {
  const client = input.client ?? prisma;
  const now = input.now ?? new Date();
  const booking = await loadContext(input.bookingId, client);
  await assertTutorCanUpload(booking, input.userId, client);

  if (!isOwnedMaterialKey(input.key, input.userId)) {
    throw new ApiError(
      "INVALID_UPLOAD_KEY",
      "That upload didn't match your account. Please try again.",
      400,
    );
  }
  const extension = input.key.split(".").pop() ?? "";
  const contentType = Object.entries(MATERIAL_TYPES).find(
    ([, type]) => type.extension === extension,
  )?.[0] as string;

  const data = await readMaterialObject(input.key);
  if (!data || data.length === 0 || data.length > MATERIAL_MAX_BYTES) {
    throw new ApiError(
      "UPLOAD_MISSING",
      "We couldn't find the uploaded file. Please try the upload again.",
      400,
    );
  }
  if (!looksLikeMaterial(contentType, data)) {
    throw new ApiError(
      "INVALID_UPLOAD",
      "That file doesn't look like a real PDF, PowerPoint, Word file or image. Please choose another one.",
      400,
      { file: "That file type doesn't match its contents." },
    );
  }

  const scan = await scanMaterial(contentType, data);
  // D068: contact details hold the file from students. The tutor isn't told.
  const fileName = cleanMaterialFileName(input.fileName, contentType);
  const holdFlags = materialHoldFlags(scan, fileName);
  const held = holdFlags.length > 0;
  const found = [...holdFlags, ...(scan.status === "scanned" ? scan.flags : [])];

  const material = await client.classMaterial.create({
    data: {
      bookingId: booking.cohortId ? null : booking.id,
      cohortId: booking.cohortId,
      tutorId: booking.tutorId,
      uploadedById: input.userId,
      key: input.key,
      fileName,
      contentType,
      sizeBytes: data.length,
      scanSummary: scanSummary(scan, scan.status === "scanned" && scan.hold.length > 0 ? [] : holdFlags),
      heldAt: held ? now : null,
      flags:
        found.length > 0
          ? {
              create: found.map((flag) => ({
                bookingId: booking.id,
                senderId: input.userId,
                type: flag.type,
                matchedText: flag.matchedText.slice(0, 120),
              })),
            }
          : undefined,
    },
    select: materialSelect,
  });

  if (!held) await notifyStudents(booking, material, now, client);
  return material;
}

/** D068: an admin lets students see a held file, and they get the email. */
export async function releaseHeldMaterial(
  materialId: string,
  bookingId: string,
  now: Date,
  client: DbClient = prisma,
): Promise<boolean> {
  const booking = await loadContext(bookingId, client);
  const released = await client.classMaterial.updateMany({
    where: {
      id: materialId,
      ...scopeWhere(booking),
      heldAt: { not: null },
      releasedAt: null,
    },
    data: { releasedAt: now },
  });
  if (released.count === 0) return false;

  const material = await client.classMaterial.findUnique({
    where: { id: materialId },
    select: materialSelect,
  });
  if (material?.status === "ACTIVE") {
    await notifyStudents(booking, material, now, client);
  }
  return true;
}

async function notifyStudents(
  booking: MaterialContext,
  material: MaterialRow,
  now: Date,
  client: DbClient,
) {
  try {
    const seats = await client.booking.findMany({
      where: booking.cohortId
        ? {
            cohortId: booking.cohortId,
            status: { in: [...MATERIAL_BOOKING_STATUSES] },
          }
        : { id: booking.id },
      select: {
        id: true,
        student: { select: { id: true, name: true, email: true } },
      },
    });
    for (const seat of seats) {
      await sendMaterialsAddedEmail({
        scopeId: booking.cohortId ?? booking.id,
        bookingId: seat.id,
        student: seat.student,
        tutorName: booking.tutor.user.name,
        courseName: booking.courseName,
        fileNames: [material.fileName],
        now,
        client,
      });
    }
  } catch (error) {
    // The file is saved; a missed email must not undo the upload.
    logger.error("materials.notify_failed", error, { materialId: material.id });
  }
}

export async function removeMaterial(input: {
  bookingId: string;
  materialId: string;
  userId: string;
  client?: DbClient;
}) {
  const client = input.client ?? prisma;
  const booking = await loadContext(input.bookingId, client);
  if (booking.tutor.userId !== input.userId) {
    throw new ApiError("FORBIDDEN", "Only the tutor who shared a file can remove it.", 403);
  }
  const result = await client.classMaterial.updateMany({
    where: { id: input.materialId, ...scopeWhere(booking), status: "ACTIVE" },
    data: { status: "REMOVED", removedAt: new Date() },
  });
  if (result.count === 0) {
    throw new ApiError("MATERIAL_NOT_FOUND", "That file was already removed.", 404);
  }
}

/** Checks the person may download the file and returns what to serve. */
export async function getMaterialForDownload(input: {
  bookingId: string;
  materialId: string;
  user: { id: string; role: string };
  client?: DbClient;
}): Promise<{ key: string; fileName: string; contentType: string }> {
  const client = input.client ?? prisma;
  const booking = await loadContext(input.bookingId, client);
  const role = roleFor(booking, input.user);
  const notFound = new ApiError(
    "MATERIAL_NOT_FOUND",
    "That file isn't available.",
    404,
  );
  if (!role) throw notFound;
  if (role !== "admin" && !bookingAllowsMaterials(booking.status)) throw notFound;

  const material = await client.classMaterial.findFirst({
    where: {
      id: input.materialId,
      ...scopeWhere(booking),
      ...visibleTo(role),
    },
    select: { key: true, fileName: true, contentType: true },
  });
  if (!material) throw notFound;
  return material;
}
