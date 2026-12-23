import type { PrismaClient } from "@prisma/client";
import { adminCan, type AdminPermission } from "@/lib/admin-roles";
import { getChatAccess } from "@/lib/chat";
import type { CurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";
import {
  emailNotification,
  NOTIFICATION_DAYS,
  NOTIFICATION_EMAIL_TYPES,
  NOTIFICATION_LIMIT,
  notificationTime,
  sortNotifications,
  type NotificationFeed,
  type NotificationItem,
} from "@/lib/notifications";
import { readAdminQueueCounts, type AdminQueueCounts } from "@/server/services/admin-overview-service";

type Reader = Pick<CurrentUser, "id" | "role" | "adminRole">;

const ADMIN_TODOS: Array<{
  count: keyof AdminQueueCounts;
  permission: AdminPermission;
  one: string;
  many: string;
  href: string;
}> = [
  { count: "submittedPayments", permission: "payments.manage", one: "payment to check", many: "payments to check", href: "/admin/payments" },
  { count: "openDisputes", permission: "disputes.manage", one: "open dispute", many: "open disputes", href: "/admin/disputes" },
  { count: "openReports", permission: "safety.manage", one: "chat report", many: "chat reports", href: "/admin/reports" },
  { count: "openFlags", permission: "safety.manage", one: "flagged message", many: "flagged messages", href: "/admin/flags" },
  { count: "pendingTutors", permission: "tutors.review", one: "tutor to review", many: "tutors to review", href: "/admin/tutors" },
  { count: "pendingRefunds", permission: "refunds.manage", one: "refund to send", many: "refunds to send", href: "/admin/refunds" },
  { count: "pendingPayouts", permission: "payouts.manage", one: "payout to send", many: "payouts to send", href: "/admin/payouts" },
  { count: "heldClasses", permission: "bookings.manage", one: "class held for checking", many: "classes held for checking", href: "/admin/bookings" },
  { count: "underFilledCohorts", permission: "cohorts.manage", one: "group class under-filled", many: "group classes under-filled", href: "/admin/cohorts" },
];

const bookingLabel = { courseName: true, startAt: true } as const;

function label(booking: { courseName: string; startAt: Date } | null): string | null {
  return booking ? `${booking.courseName}, session on ${notificationTime(booking.startAt)}` : null;
}

export async function readNotifications(
  user: Reader,
  client: PrismaClient = prisma,
  now: Date = new Date(),
): Promise<NotificationFeed> {
  const since = new Date(now.getTime() - NOTIFICATION_DAYS * 86_400_000);
  const mine = { OR: [{ studentId: user.id }, { tutor: { userId: user.id } }] };

  const [me, logs, messages, disputes, tutor, counts] = await Promise.all([
    client.user.findUnique({ where: { id: user.id }, select: { notificationsSeenAt: true } }),
    client.emailLog.findMany({
      where: { userId: user.id, type: { in: NOTIFICATION_EMAIL_TYPES }, createdAt: { gte: since } },
      // Never the subject or body: they can hold one-time links.
      select: { id: true, type: true, dedupeKey: true, bookingId: true, createdAt: true, booking: { select: bookingLabel } },
      orderBy: { createdAt: "desc" },
      take: NOTIFICATION_LIMIT * 2,
    }),
    // Every recent message in my chats, my own included: replying means I've read them.
    client.message.findMany({
      where: { booking: mine, OR: [{ createdAt: { gte: since } }, { releasedAt: { gte: since } }] },
      select: {
        bookingId: true,
        senderId: true,
        createdAt: true,
        heldAt: true,
        releasedAt: true,
        sender: { select: { name: true } },
        booking: { select: { status: true, endAt: true, completedAt: true, cancelledAt: true, ...bookingLabel } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    client.dispute.findMany({
      where: { booking: mine, OR: [{ createdAt: { gte: since } }, { resolvedAt: { gte: since } }] },
      select: { id: true, bookingId: true, openedById: true, createdAt: true, resolvedAt: true, booking: { select: bookingLabel } },
    }),
    user.role === "TUTOR"
      ? client.tutorProfile.findUnique({
          where: { userId: user.id },
          select: {
            id: true,
            status: true,
            approvedAt: true,
            edits: {
              where: { status: { in: ["APPROVED", "REJECTED"] }, reviewedAt: { gte: since } },
              select: { id: true, status: true, reviewedAt: true },
            },
            // An open ask to a live tutor (D091); hidden while their fix waits.
            changeRequests: {
              where: { resolvedAt: null, tutor: { edits: { none: { status: "PENDING" } } } },
              select: { id: true, createdAt: true },
              take: 1,
            },
          },
        })
      : null,
    user.role === "ADMIN" ? readAdminQueueCounts(client) : null,
  ]);

  const seenAt = me?.notificationsSeenAt ?? now;
  const items: NotificationItem[] = [];
  const event = (item: Omit<NotificationItem, "at" | "unread">, at: Date, newAt: Date = at) =>
    items.push({ ...item, at: at.toISOString(), unread: newAt > seenAt });

  for (const log of logs) {
    const found = emailNotification(log);
    if (found) event({ id: log.id, ...found, detail: label(log.booking) }, log.createdAt);
  }

  const lastMine = new Map<string, Date>();
  for (const message of messages) {
    if (message.senderId !== user.id) continue;
    const previous = lastMine.get(message.bookingId);
    if (!previous || message.createdAt > previous) lastMine.set(message.bookingId, message.createdAt);
  }
  // One entry per chat: newest message shown, newest arrival (or release) decides "new".
  const chats = new Map<string, { message: (typeof messages)[number]; arrived: Date }>();
  for (const message of messages) {
    const { bookingId, booking, senderId, heldAt, releasedAt, createdAt } = message;
    // A held message must stay invisible until the team releases it (D068).
    if (senderId === user.id || (heldAt && !releasedAt)) continue;
    if (!getChatAccess(booking, now).readable) continue;
    const arrived = releasedAt ?? createdAt;
    const replied = lastMine.get(bookingId);
    if (replied && replied >= arrived) continue;
    const chat = chats.get(bookingId);
    if (!chat) chats.set(bookingId, { message, arrived });
    else if (arrived > chat.arrived) chat.arrived = arrived;
  }
  for (const [bookingId, { message, arrived }] of chats) {
    event(
      { id: `chat:${bookingId}`, kind: "chat", title: `New message from ${message.sender.name}`, detail: label(message.booking), href: `/bookings/${bookingId}#chat` },
      message.createdAt,
      arrived,
    );
  }

  for (const dispute of disputes) {
    const base = { kind: "alert" as const, detail: label(dispute.booking), href: `/bookings/${dispute.bookingId}` };
    if (dispute.resolvedAt) {
      event({ ...base, id: `dispute-done:${dispute.id}`, title: "The team decided a dispute" }, dispute.resolvedAt);
    } else if (dispute.openedById !== user.id) {
      event({ ...base, id: `dispute:${dispute.id}`, title: "A problem was reported on your session" }, dispute.createdAt);
    }
  }

  if (tutor) {
    const profile = (id: string, title: string, at: Date) =>
      event({ id, kind: "account", title, detail: null, href: "/tutor/profile" }, at);
    if (tutor.status === "APPROVED" && tutor.approvedAt && tutor.approvedAt >= since) {
      profile("tutor-approved", "Your tutor profile is approved", tutor.approvedAt);
    }
    if (tutor.status === "REJECTED" || tutor.status === "SUSPENDED") {
      // The audit log has when it happened; the profile's updatedAt moves on any write.
      const rejected = tutor.status === "REJECTED";
      const decision = await client.auditLog.findFirst({
        where: { entityType: "TutorProfile", entityId: tutor.id, action: rejected ? "TUTOR_REJECTED" : "TUTOR_SUSPENDED" },
        select: { createdAt: true },
        orderBy: { createdAt: "desc" },
      });
      if (decision && decision.createdAt >= since) {
        profile(
          rejected ? "tutor-rejected" : "tutor-suspended",
          rejected ? "Your tutor profile needs changes" : "Your tutor profile is paused",
          decision.createdAt,
        );
      }
    }
    const [asked] = tutor.changeRequests;
    if (tutor.status === "APPROVED" && asked) {
      profile(`asked:${asked.id}`, "Your tutor profile needs changes", asked.createdAt);
    }
    for (const edit of tutor.edits) {
      profile(
        `edit:${edit.id}`,
        edit.status === "APPROVED" ? "Your profile changes are live" : "Your profile changes need another look",
        edit.reviewedAt as Date,
      );
    }
  }

  if (counts) {
    for (const todo of ADMIN_TODOS) {
      const count = Number(counts[todo.count] ?? 0);
      if (count === 0 || !adminCan(user, todo.permission)) continue;
      items.push({
        id: `todo:${todo.count}`,
        kind: "todo",
        title: `${count} ${count === 1 ? todo.one : todo.many}`,
        detail: null,
        href: todo.href,
        at: null,
        unread: true,
      });
    }
  }

  const sorted = sortNotifications(items);
  return { items: sorted, unread: sorted.filter((item) => item.unread).length, asOf: now.toISOString() };
}

/** Marks everything up to `asOf` as seen. Never moves backwards or into the future. */
export async function markNotificationsSeen(
  userId: string,
  asOf: Date,
  client: PrismaClient = prisma,
  now: Date = new Date(),
): Promise<void> {
  const upTo = asOf > now ? now : asOf;
  await client.user.updateMany({
    where: { id: userId, OR: [{ notificationsSeenAt: null }, { notificationsSeenAt: { lt: upTo } }] },
    data: { notificationsSeenAt: upTo },
  });
}
