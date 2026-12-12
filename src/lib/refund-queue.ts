/**
 * Refund queue grouping (D062). A booking can owe a session refund and a
 * goodwill payment at once; the admin sends them as one bKash transfer, so the
 * queue shows one row per booking with the total and the number to send to.
 */

export type RefundQueueItem = {
  id: string;
  bookingId: string;
  amount: number;
  createdAt: Date;
  /** The bKash number the student paid from (Payment.senderPhone). */
  senderPhone: string | null;
  /** The phone on the student's account. */
  studentPhone: string | null;
};

export type RefundSendSource = "PAID_FROM" | "PROFILE" | "NONE";

export type RefundSendGroup<T extends RefundQueueItem> = {
  bookingId: string;
  refundIds: string[];
  items: T[];
  total: number;
  oldestAt: Date;
  sendTo: string | null;
  sendToSource: RefundSendSource;
};

/** Groups pending refunds by booking, oldest booking first. */
export function groupRefundsForSending<T extends RefundQueueItem>(
  items: readonly T[],
): RefundSendGroup<T>[] {
  const groups = new Map<string, RefundSendGroup<T>>();

  for (const item of items) {
    let group = groups.get(item.bookingId);
    if (!group) {
      const sendTo = item.senderPhone ?? item.studentPhone ?? null;
      group = {
        bookingId: item.bookingId,
        refundIds: [],
        items: [],
        total: 0,
        oldestAt: item.createdAt,
        sendTo,
        sendToSource: item.senderPhone
          ? "PAID_FROM"
          : item.studentPhone
            ? "PROFILE"
            : "NONE",
      };
      groups.set(item.bookingId, group);
    }
    group.refundIds.push(item.id);
    group.items.push(item);
    group.total += item.amount;
    if (item.createdAt < group.oldestAt) group.oldestAt = item.createdAt;
  }

  return [...groups.values()].sort(
    (a, b) => a.oldestAt.getTime() - b.oldestAt.getTime(),
  );
}
