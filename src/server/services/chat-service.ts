import type { Prisma, PrismaClient } from "@prisma/client";
import {
  CHAT_MESSAGE_LIMIT,
  CHAT_MESSAGE_MAX_LENGTH,
  CHAT_RATE_LIMIT,
  CHAT_RATE_WINDOW_MS,
  chatReportCategoryLabels,
  type ChatReportCategory,
} from "@/config/chat";
import { ApiError } from "@/lib/api";
import { getChatAccess, type ChatAccess } from "@/lib/chat";
import { prisma } from "@/lib/db";
import {
  detectChatFlags,
  flagReasonFor,
  shouldHoldMessage,
} from "@/lib/flags";
import { triggerNewMessage } from "@/lib/realtime/pusher-server";
import {
  sendFlagAdminAlert,
  sendReportAdminAlert,
} from "@/lib/email/safety-emails";
import type { ChatMessageDto } from "@/types/chat";
import { assertAccountActive } from "@/server/services/account-service";
import { escalateRepeatFlagger } from "@/server/services/people-service";

export type DbClient = PrismaClient;

const chatBookingSelect = {
  id: true,
  code: true,
  status: true,
  startAt: true,
  endAt: true,
  completedAt: true,
  cancelledAt: true,
  student: { select: { id: true, name: true } },
  tutor: {
    select: {
      userId: true,
      user: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.BookingSelect;

export type ChatBookingContext = Prisma.BookingGetPayload<{
  select: typeof chatBookingSelect;
}>;

export async function getChatBookingForParticipant(
  bookingId: string,
  userId: string,
  client: DbClient = prisma,
): Promise<ChatBookingContext | null> {
  return client.booking.findFirst({
    where: {
      id: bookingId,
      OR: [{ studentId: userId }, { tutor: { userId } }],
    },
    select: chatBookingSelect,
  });
}

const participantMessageSelect = {
  id: true,
  content: true,
  createdAt: true,
  sender: { select: { id: true, name: true } },
} satisfies Prisma.MessageSelect;

type ParticipantMessage = Prisma.MessageGetPayload<{
  select: typeof participantMessageSelect;
}>;

export function toChatMessageDto(message: ParticipantMessage): ChatMessageDto {
  return {
    id: message.id,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
    sender: message.sender,
  };
}

/**
 * D068: a held message is visible to its sender as if it were delivered, and
 * to nobody else until an admin releases it.
 */
export function visibleMessagesWhere(
  bookingId: string,
  viewerId: string,
): Prisma.MessageWhereInput {
  return {
    bookingId,
    OR: [
      { heldAt: null },
      { releasedAt: { not: null } },
      { senderId: viewerId },
    ],
  };
}

export async function listChatMessages(
  bookingId: string,
  viewerId: string,
  client: DbClient = prisma,
  take = CHAT_MESSAGE_LIMIT,
): Promise<ChatMessageDto[]> {
  const rows = await client.message.findMany({
    where: visibleMessagesWhere(bookingId, viewerId),
    select: participantMessageSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });

  return rows.reverse().map(toChatMessageDto);
}

export type SendMessageInput = {
  bookingId: string;
  senderId: string;
  content: string;
  client?: DbClient;
};

export async function sendChatMessage(
  input: SendMessageInput,
): Promise<{ message: ChatMessageDto; flags: number }> {
  const client = input.client ?? prisma;
  await assertAccountActive(input.senderId, {}, client);
  const content = input.content.trim();

  if (!content) {
    throw new ApiError("EMPTY_MESSAGE", "Write a message first.", 400, {
      content: "Write a message first.",
    });
  }
  if (content.length > CHAT_MESSAGE_MAX_LENGTH) {
    throw new ApiError(
      "MESSAGE_TOO_LONG",
      `Keep it under ${CHAT_MESSAGE_MAX_LENGTH} characters.`,
      400,
      { content: `Keep it under ${CHAT_MESSAGE_MAX_LENGTH} characters.` },
    );
  }

  const booking = await getChatBookingForParticipant(
    input.bookingId,
    input.senderId,
    client,
  );
  if (!booking) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking.",
      404,
    );
  }

  const now = new Date();
  const access = getChatAccess(booking, now);
  if (!access.readable) {
    throw new ApiError(
      "CHAT_CLOSED",
      "This chat is closed. The transcript is kept privately for safety.",
      410,
    );
  }
  if (!access.writable) {
    throw new ApiError(
      "CHAT_READ_ONLY",
      "This chat is read-only now because the booking has ended. The transcript stays here for seven days.",
      409,
    );
  }

  const recentCount = await client.message.count({
    where: {
      senderId: input.senderId,
      createdAt: { gte: new Date(now.getTime() - CHAT_RATE_WINDOW_MS) },
    },
  });
  if (recentCount >= CHAT_RATE_LIMIT) {
    throw new ApiError(
      "RATE_LIMITED",
      "You're sending messages too quickly. Please wait a minute and try again.",
      429,
    );
  }

  const detected = detectChatFlags(content);
  const flagReason = flagReasonFor(detected);
  const held = shouldHoldMessage(content);

  // Nested create keeps the message and its flags atomic without an
  // interactive transaction, which can time out against a remote pooler.
  const message = await client.message.create({
    data: {
      bookingId: booking.id,
      senderId: input.senderId,
      content,
      flagged: detected.length > 0,
      flagReason,
      heldAt: held ? now : null,
      flags:
        detected.length > 0
          ? {
              create: detected.map((flag) => ({
                bookingId: booking.id,
                senderId: input.senderId,
                type: flag.type,
                matchedText: flag.matchedText.slice(0, 120),
              })),
            }
          : undefined,
    },
    select: participantMessageSelect,
  });

  const dto = toChatMessageDto(message);

  // Persisted first. Triggering and admin alerting are best-effort. A held
  // message is never broadcast: the sender already has it from this response.
  if (!held) await triggerNewMessage(booking.id, { message: dto });

  if (detected.length > 0) {
    // D065: three flagged messages in 30 days put the sender on fraud watch.
    await escalateRepeatFlagger(input.senderId, { now }, client);
    await sendFlagAdminAlert({
      messageId: message.id,
      senderId: input.senderId,
      now,
      bookingId: booking.id,
      bookingCode: booking.code,
      senderName: message.sender.name,
      flagSummary: flagReason ?? "safety keyword",
      client,
    });
  }

  // The sender is never told a message was flagged or held (D068).
  return { message: dto, flags: detected.length };
}

/**
 * D068: an admin delivers a held message. It appears for the other person at
 * its original time, through the same realtime channel as a new message.
 */
export async function releaseHeldMessage(
  messageId: string,
  now: Date,
  client: DbClient = prisma,
): Promise<boolean> {
  const released = await client.message.updateMany({
    where: { id: messageId, heldAt: { not: null }, releasedAt: null },
    data: { releasedAt: now },
  });
  if (released.count === 0) return false;

  const message = await client.message.findUnique({
    where: { id: messageId },
    select: { ...participantMessageSelect, bookingId: true },
  });
  if (message) {
    await triggerNewMessage(message.bookingId, {
      message: toChatMessageDto(message),
    });
  }
  return true;
}

export type CreateChatReportInput = {
  bookingId: string;
  reporterId: string;
  category: ChatReportCategory;
  details: string;
  client?: DbClient;
};

export async function createChatReport(input: CreateChatReportInput) {
  const client = input.client ?? prisma;
  await assertAccountActive(input.reporterId, {}, client);
  const booking = await getChatBookingForParticipant(
    input.bookingId,
    input.reporterId,
    client,
  );
  if (!booking) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking.",
      404,
    );
  }

  const access = getChatAccess(booking, new Date());
  if (!access.readable) {
    throw new ApiError(
      "CHAT_CLOSED",
      "This chat is closed. Contact support if you still need to report something.",
      410,
    );
  }

  const existing = await client.chatReport.findFirst({
    where: {
      bookingId: booking.id,
      reporterId: input.reporterId,
      status: { in: ["OPEN", "REVIEWING"] },
    },
    select: { id: true },
  });
  if (existing) {
    throw new ApiError(
      "REPORT_EXISTS",
      "You've already sent a report about this booking. Our team has it and will follow up.",
      409,
    );
  }

  const reportedUserId =
    booking.student.id === input.reporterId
      ? booking.tutor.user.id
      : booking.student.id;

  const report = await client.chatReport.create({
    data: {
      bookingId: booking.id,
      reporterId: input.reporterId,
      reportedUserId,
      category: input.category,
      details: input.details.trim(),
    },
    select: {
      id: true,
      category: true,
      createdAt: true,
    },
  });

  const reporter =
    booking.student.id === input.reporterId
      ? booking.student
      : booking.tutor.user;
  const reported =
    booking.student.id === input.reporterId
      ? booking.tutor.user
      : booking.student;

  await sendReportAdminAlert({
    reportId: report.id,
    bookingId: booking.id,
    bookingCode: booking.code,
    categoryLabel: chatReportCategoryLabels[report.category],
    reporterName: reporter.name,
    reportedName: reported.name,
    details: input.details.trim(),
    client,
  });

  return report;
}

export type ChatParticipantView = {
  booking: ChatBookingContext;
  access: ChatAccess;
};

export async function getChatParticipantView(
  bookingId: string,
  userId: string,
  client: DbClient = prisma,
): Promise<ChatParticipantView | null> {
  const booking = await getChatBookingForParticipant(
    bookingId,
    userId,
    client,
  );
  if (!booking) return null;
  return { booking, access: getChatAccess(booking, new Date()) };
}

const adminMessageSelect = {
  id: true,
  content: true,
  flagged: true,
  flagReason: true,
  heldAt: true,
  releasedAt: true,
  createdAt: true,
  sender: { select: { id: true, name: true, role: true } },
  flags: {
    orderBy: { createdAt: "asc" as const },
    select: {
      id: true,
      type: true,
      matchedText: true,
      status: true,
      createdAt: true,
    },
  },
} satisfies Prisma.MessageSelect;

export type AdminChatMessage = Prisma.MessageGetPayload<{
  select: typeof adminMessageSelect;
}>;

const adminReportSelect = {
  id: true,
  category: true,
  details: true,
  status: true,
  createdAt: true,
  resolvedAt: true,
  reporter: { select: { id: true, name: true, email: true } },
  reportedUser: { select: { id: true, name: true, email: true } },
} satisfies Prisma.ChatReportSelect;

export type AdminChatReport = Prisma.ChatReportGetPayload<{
  select: typeof adminReportSelect;
}>;

export async function getAdminChatData(
  bookingId: string,
  client: DbClient = prisma,
): Promise<{ messages: AdminChatMessage[]; reports: AdminChatReport[] }> {
  const [messages, reports] = await Promise.all([
    client.message.findMany({
      where: { bookingId },
      select: adminMessageSelect,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    client.chatReport.findMany({
      where: { bookingId },
      select: adminReportSelect,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return { messages, reports };
}

export { adminReportSelect };
