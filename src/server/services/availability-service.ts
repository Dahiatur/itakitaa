import type { Prisma, PrismaClient, TutorStatus } from "@prisma/client";
import { ApiError } from "@/lib/api";
import {
  DAY_LABELS,
  findOverlappingWindow,
  formatMinuteLabel,
  formatWindowLabel,
  validateWindowShape,
  type WindowShapeResult,
} from "@/lib/availability";
import { prisma } from "@/lib/db";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import type { AvailabilityWindowInput } from "@/lib/validation/availability";
import { MAX_AVAILABILITY_WINDOWS } from "@/config/booking";

export type DbClient = PrismaClient;

export const availabilitySelect = {
  id: true,
  dayOfWeek: true,
  startMinute: true,
  endMinute: true,
} satisfies Prisma.AvailabilityWindowSelect;

export type AvailabilityWindowView = Prisma.AvailabilityWindowGetPayload<{
  select: typeof availabilitySelect;
}>;

type OwnedProfile = { id: string; status: TutorStatus };

async function getOwnedTutorProfile(
  userId: string,
  client: DbClient,
): Promise<OwnedProfile> {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      tutorProfile: { select: { id: true, status: true } },
    },
  });

  if (!user) {
    throw new ApiError("UNAUTHENTICATED", "Please log in to continue.", 401);
  }

  if (user.role !== "TUTOR" || !user.tutorProfile) {
    throw new ApiError(
      "FORBIDDEN",
      "Weekly availability is only for tutor accounts.",
      403,
    );
  }

  return user.tutorProfile;
}

function assertAvailabilityPublishable(status: TutorStatus): void {
  if (status === "APPROVED") return;

  throw new ApiError(
    "AVAILABILITY_LOCKED",
    "Availability opens once your profile is approved. We'll email you as soon as the review is done, and then students can book these hours.",
    409,
  );
}

function shapeFields(
  shape: Extract<WindowShapeResult, { ok: false }>,
): Record<string, string> {
  const fields: Record<string, string> = {};
  if (shape.startMinute) fields.startMinute = shape.startMinute;
  if (shape.endMinute) fields.endMinute = shape.endMinute;
  if (shape.form) fields.form = shape.form;
  return fields;
}

function overlapMessage(window: AvailabilityWindowInput, other: {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}): string {
  return `That overlaps your ${formatWindowLabel(other)} window on ${
    DAY_LABELS[window.dayOfWeek]
  }. Please choose different hours.`;
}

export async function listAvailability(
  userId: string,
  client: DbClient = prisma,
): Promise<AvailabilityWindowView[]> {
  const profile = await getOwnedTutorProfile(userId, client);

  return client.availabilityWindow.findMany({
    where: { tutorId: profile.id },
    select: availabilitySelect,
    orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
  });
}

export async function createAvailabilityWindow(
  userId: string,
  input: AvailabilityWindowInput,
  client: DbClient = prisma,
): Promise<AvailabilityWindowView> {
  const profile = await getOwnedTutorProfile(userId, client);
  assertAvailabilityPublishable(profile.status);

  const shape = validateWindowShape(input);
  if (!shape.ok) {
    throw new ApiError(
      "INVALID_WINDOW",
      "That window isn't quite right yet.",
      400,
      shapeFields(shape),
    );
  }

  const existing = await client.availabilityWindow.findMany({
    where: { tutorId: profile.id },
    select: availabilitySelect,
  });

  if (existing.length >= MAX_AVAILABILITY_WINDOWS) {
    throw new ApiError(
      "TOO_MANY_WINDOWS",
      `You can publish up to ${MAX_AVAILABILITY_WINDOWS} weekly windows. Remove one you no longer use before adding another.`,
      400,
    );
  }

  const overlap = findOverlappingWindow(input, existing);
  if (overlap) {
    throw new ApiError("WINDOW_OVERLAP", overlapMessage(input, overlap), 409, {
      startMinute: "That time overlaps a window you already published.",
      endMinute: "That time overlaps a window you already published.",
    });
  }

  try {
    return await client.availabilityWindow.create({
      data: {
        tutorId: profile.id,
        dayOfWeek: input.dayOfWeek,
        startMinute: input.startMinute,
        endMinute: input.endMinute,
      },
      select: availabilitySelect,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        "WINDOW_EXISTS",
        `You already have a window starting at ${formatMinuteLabel(
          input.startMinute,
        )} on ${DAY_LABELS[input.dayOfWeek]}.`,
        409,
      );
    }
    throw error;
  }
}

export async function updateAvailabilityWindow(
  userId: string,
  windowId: string,
  input: AvailabilityWindowInput,
  client: DbClient = prisma,
): Promise<AvailabilityWindowView> {
  const profile = await getOwnedTutorProfile(userId, client);
  assertAvailabilityPublishable(profile.status);

  const current = await client.availabilityWindow.findFirst({
    where: { id: windowId, tutorId: profile.id },
    select: availabilitySelect,
  });

  if (!current) {
    throw new ApiError(
      "WINDOW_NOT_FOUND",
      "We couldn't find that window. It may already be removed.",
      404,
    );
  }

  const shape = validateWindowShape(input);
  if (!shape.ok) {
    throw new ApiError(
      "INVALID_WINDOW",
      "That window isn't quite right yet.",
      400,
      shapeFields(shape),
    );
  }

  const others = await client.availabilityWindow.findMany({
    where: { tutorId: profile.id, id: { not: windowId } },
    select: availabilitySelect,
  });

  const overlap = findOverlappingWindow(input, others);
  if (overlap) {
    throw new ApiError("WINDOW_OVERLAP", overlapMessage(input, overlap), 409, {
      startMinute: "That time overlaps another window.",
      endMinute: "That time overlaps another window.",
    });
  }

  try {
    return await client.availabilityWindow.update({
      where: { id: current.id },
      data: {
        dayOfWeek: input.dayOfWeek,
        startMinute: input.startMinute,
        endMinute: input.endMinute,
      },
      select: availabilitySelect,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        "WINDOW_EXISTS",
        `You already have a window starting at ${formatMinuteLabel(
          input.startMinute,
        )} on ${DAY_LABELS[input.dayOfWeek]}.`,
        409,
      );
    }
    throw error;
  }
}

export async function deleteAvailabilityWindow(
  userId: string,
  windowId: string,
  client: DbClient = prisma,
): Promise<{ id: string }> {
  const profile = await getOwnedTutorProfile(userId, client);
  assertAvailabilityPublishable(profile.status);

  const deleted = await client.availabilityWindow.deleteMany({
    where: { id: windowId, tutorId: profile.id },
  });

  if (deleted.count === 0) {
    throw new ApiError(
      "WINDOW_NOT_FOUND",
      "We couldn't find that window. It may already be removed.",
      404,
    );
  }

  return { id: windowId };
}
