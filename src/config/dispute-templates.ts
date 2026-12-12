import type { DisputeOutcomeValue } from "@/config/completion";

/**
 * Ready-made dispute outcomes (D062). A template fills in the outcome, the
 * amounts and a starting note; the admin can still edit all three, and the
 * service validates the final split as before.
 */
export type DisputeTemplateKey =
  | "SESSION_HAPPENED"
  | "TUTOR_ABSENT"
  | "STUDENT_ABSENT"
  | "CUT_SHORT"
  | "POOR_SESSION";

export type DisputeTemplate = {
  key: DisputeTemplateKey;
  label: string;
  outcome: DisputeOutcomeValue;
  /** Percent of what the student paid that goes back to them. */
  refundPercent: number;
  /** Percent of the tutor's normal payout that the tutor receives. */
  payoutPercent: number;
  note: string;
};

export const DISPUTE_TEMPLATES: readonly DisputeTemplate[] = [
  {
    key: "SESSION_HAPPENED",
    label: "Session happened as booked",
    outcome: "RELEASE_FULL",
    refundPercent: 0,
    payoutPercent: 100,
    note: "The join records and chat show the session took place as booked, so the tutor is paid in full and no refund is due.",
  },
  {
    key: "TUTOR_ABSENT",
    label: "Tutor didn't join",
    outcome: "REFUND_FULL",
    refundPercent: 100,
    payoutPercent: 0,
    note: "The tutor did not join the session, so the student gets a full refund and the tutor is not paid.",
  },
  {
    key: "STUDENT_ABSENT",
    label: "Student didn't join",
    outcome: "RELEASE_FULL",
    refundPercent: 0,
    payoutPercent: 100,
    note: "The tutor was present and the student did not join, so under the no-show rule there is no refund and the tutor is paid in full.",
  },
  {
    key: "CUT_SHORT",
    label: "Session cut short, split 50/50",
    outcome: "RELEASE_PARTIAL",
    refundPercent: 50,
    payoutPercent: 50,
    note: "The session started but ended early. Half is refunded to the student and the tutor is paid for half.",
  },
  {
    key: "POOR_SESSION",
    label: "Session not as described, refund half",
    outcome: "REFUND_PARTIAL",
    refundPercent: 50,
    payoutPercent: 0,
    note: "The session did not match what was booked. Half is refunded to the student and the booking is closed without a tutor payout.",
  },
] as const;

export const DISPUTE_TEMPLATES_BY_KEY: Record<
  DisputeTemplateKey,
  DisputeTemplate
> = Object.fromEntries(DISPUTE_TEMPLATES.map((t) => [t.key, t])) as Record<
  DisputeTemplateKey,
  DisputeTemplate
>;
