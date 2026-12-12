import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

export type DbClient = PrismaClient;

const queueBookingSelect = {
  id: true,
  code: true,
  status: true,
  courseName: true,
  startAt: true,
  endAt: true,
  sessionFee: true,
  paymentReviewExpiresAt: true,
  cohort: { select: { title: true } },
  student: { select: { name: true, email: true, phone: true } },
  tutor: {
    select: {
      slug: true,
      user: { select: { name: true, email: true, phone: true } },
    },
  },
} satisfies Prisma.BookingSelect;

const paymentQueueInclude = {
  booking: { select: queueBookingSelect },
} satisfies Prisma.PaymentInclude;

export type PaymentQueueRow = Prisma.PaymentGetPayload<{
  include: typeof paymentQueueInclude;
}>;

export async function listPaymentsForReview(
  options: { q?: string } = {},
  client: DbClient = prisma,
): Promise<PaymentQueueRow[]> {
  const q = options.q?.trim() ?? "";

  return client.payment.findMany({
    where: {
      AND: [
        { status: "SUBMITTED" },
        q
          ? {
              OR: [
                { trxId: { contains: q, mode: "insensitive" } },
                { senderPhone: { contains: q, mode: "insensitive" } },
                { providerRef: { contains: q, mode: "insensitive" } },
                {
                  booking: {
                    code: { contains: q, mode: "insensitive" },
                  },
                },
                {
                  booking: {
                    student: {
                      name: { contains: q, mode: "insensitive" },
                    },
                  },
                },
                {
                  booking: {
                    student: {
                      email: { contains: q, mode: "insensitive" },
                    },
                  },
                },
                {
                  booking: {
                    tutor: {
                      user: {
                        name: { contains: q, mode: "insensitive" },
                      },
                    },
                  },
                },
                {
                  booking: {
                    tutor: {
                      user: {
                        email: { contains: q, mode: "insensitive" },
                      },
                    },
                  },
                },
              ],
            }
          : {},
      ],
    },
    orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
    take: 100,
    include: paymentQueueInclude,
  });
}

export async function listRecentPaymentDecisions(
  client: DbClient = prisma,
  take = 8,
): Promise<PaymentQueueRow[]> {
  return client.payment.findMany({
    where: { status: { in: ["HELD", "FAILED", "REFUND_PENDING"] } },
    orderBy: { updatedAt: "desc" },
    take,
    include: paymentQueueInclude,
  });
}

const paymentDetailInclude = {
  booking: {
    select: {
      id: true,
      code: true,
      status: true,
      courseName: true,
      university: true,
      startAt: true,
      endAt: true,
      sessionFee: true,
      commissionPercent: true,
      meetLink: true,
      holdExpiresAt: true,
      paymentReviewExpiresAt: true,
      cancellationReason: true,
      cancellationNote: true,
      cohort: { select: { id: true, code: true, title: true, status: true } },
      student: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      tutor: {
        select: {
          id: true,
          slug: true,
          userId: true,
          meetLink: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
      },
      payout: true,
    },
  },
  refunds: { orderBy: { createdAt: "asc" as const } },
} satisfies Prisma.PaymentInclude;

export type PaymentDetail = Prisma.PaymentGetPayload<{
  include: typeof paymentDetailInclude;
}>;

export async function getPaymentDetail(
  paymentId: string,
  client: DbClient = prisma,
): Promise<PaymentDetail | null> {
  return client.payment.findUnique({
    where: { id: paymentId },
    include: paymentDetailInclude,
  });
}

const refundQueueInclude = {
  booking: {
    select: {
      id: true,
      code: true,
      startAt: true,
      sessionFee: true,
      courseName: true,
      cohortId: true,
      cancellationReason: true,
      student: { select: { name: true, email: true, phone: true } },
      tutor: { select: { user: { select: { name: true } } } },
    },
  },
  payment: {
    select: {
      id: true,
      amount: true,
      amountDue: true,
      refundedAmount: true,
      status: true,
      senderPhone: true,
      trxId: true,
    },
  },
} satisfies Prisma.RefundInclude;

export type RefundQueueRow = Prisma.RefundGetPayload<{
  include: typeof refundQueueInclude;
}>;

export async function listPendingRefunds(
  options: { q?: string } = {},
  client: DbClient = prisma,
): Promise<RefundQueueRow[]> {
  const q = options.q?.trim() ?? "";

  return client.refund.findMany({
    where: {
      AND: [
        { status: "PENDING" },
        q
          ? {
              OR: [
                { reason: { contains: q, mode: "insensitive" } },
                {
                  booking: {
                    code: { contains: q, mode: "insensitive" },
                  },
                },
                {
                  booking: {
                    student: {
                      name: { contains: q, mode: "insensitive" },
                    },
                  },
                },
                {
                  booking: {
                    student: {
                      email: { contains: q, mode: "insensitive" },
                    },
                  },
                },
                {
                  payment: {
                    trxId: { contains: q, mode: "insensitive" },
                  },
                },
                { payment: { senderPhone: { contains: q } } },
              ],
            }
          : {},
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: refundQueueInclude,
  });
}

export async function listRecentRefunds(
  client: DbClient = prisma,
  take = 8,
): Promise<RefundQueueRow[]> {
  return client.refund.findMany({
    where: { status: { in: ["PAID", "FAILED"] } },
    orderBy: { processedAt: "desc" },
    take,
    include: refundQueueInclude,
  });
}

const payoutQueueInclude = {
  booking: {
    select: {
      id: true,
      code: true,
      startAt: true,
      courseName: true,
      student: { select: { name: true } },
    },
  },
  tutor: {
    select: {
      slug: true,
      user: { select: { name: true, email: true, phone: true } },
    },
  },
} satisfies Prisma.PayoutInclude;

export type PayoutQueueRow = Prisma.PayoutGetPayload<{
  include: typeof payoutQueueInclude;
}>;

export async function listPendingPayouts(
  options: { q?: string } = {},
  client: DbClient = prisma,
): Promise<PayoutQueueRow[]> {
  const q = options.q?.trim() ?? "";

  return client.payout.findMany({
    where: {
      AND: [
        { status: "PENDING" },
        q
          ? {
              OR: [
                { trxId: { contains: q, mode: "insensitive" } },
                { notes: { contains: q, mode: "insensitive" } },
                {
                  booking: {
                    code: { contains: q, mode: "insensitive" },
                  },
                },
                {
                  tutor: {
                    user: {
                      name: { contains: q, mode: "insensitive" },
                    },
                  },
                },
                {
                  tutor: {
                    user: {
                      email: { contains: q, mode: "insensitive" },
                    },
                  },
                },
                {
                  tutor: {
                    user: {
                      phone: { contains: q, mode: "insensitive" },
                    },
                  },
                },
              ],
            }
          : {},
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: payoutQueueInclude,
  });
}

export async function listRecentPayouts(
  client: DbClient = prisma,
  take = 8,
): Promise<PayoutQueueRow[]> {
  return client.payout.findMany({
    where: { status: { in: ["PAID", "CANCELLED"] } },
    orderBy: { updatedAt: "desc" },
    take,
    include: payoutQueueInclude,
  });
}

const adminBookingInclude = {
  student: {
    select: { id: true, name: true, email: true, phone: true },
  },
  tutor: {
    select: {
      id: true,
      slug: true,
      userId: true,
      meetLink: true,
      user: {
        select: { id: true, name: true, email: true, phone: true },
      },
    },
  },
  course: { select: { id: true, courseName: true, universityCode: true } },
  payment: true,
  refunds: { orderBy: { createdAt: "asc" as const } },
  payout: true,
  dispute: {
    include: {
      openedBy: { select: { id: true, name: true, email: true, role: true } },
    },
  },
  joinLogs: {
    orderBy: { clickedAt: "asc" as const },
    select: {
      id: true,
      role: true,
      clickedAt: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
  review: {
    select: {
      id: true,
      rating: true,
      comment: true,
      isHidden: true,
      createdAt: true,
    },
  },
  strikes: {
    orderBy: { createdAt: "desc" as const },
    select: {
      id: true,
      type: true,
      reason: true,
      isActive: true,
      createdAt: true,
    },
  },
} satisfies Prisma.BookingInclude;

export type AdminBookingDetail = Prisma.BookingGetPayload<{
  include: typeof adminBookingInclude;
}>;

export async function getAdminBookingDetail(
  bookingId: string,
  client: DbClient = prisma,
): Promise<AdminBookingDetail | null> {
  return client.booking.findUnique({
    where: { id: bookingId },
    include: adminBookingInclude,
  });
}

export async function listRecentBookingsForAdmin(
  client: DbClient = prisma,
  take = 10,
): Promise<AdminBookingDetail[]> {
  return client.booking.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: adminBookingInclude,
  });
}
