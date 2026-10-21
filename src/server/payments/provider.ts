import { getPaymentProviderName, getPlatformBkashNumber } from "@/lib/env";

/**
 * Gateway-neutral payment interface from docs/PAYMENTS_SPEC.md. Booking and
 * money services call this layer, never a gateway directly. The manual
 * provider is the only implementation at launch; bKash merchant arrives in M11
 * and must not change booking transitions.
 */
export interface PaymentProvider {
  readonly id: "manual" | "bkash";

  createCharge(input: {
    bookingId: string;
    paymentId: string;
    amount: number;
    reference: string;
  }): Promise<{
    redirectUrl?: string;
    instructions?: string;
    providerRef?: string;
  }>;

  verifyCharge(input: {
    paymentId: string;
    providerRef: string;
    payload?: unknown;
  }): Promise<{
    status: "paid" | "failed" | "pending";
    paidAmount?: number;
    providerTrxId?: string;
    raw?: unknown;
  }>;

  refund(input: {
    paymentId: string;
    amount: number;
    reason: string;
  }): Promise<{
    status: "pending" | "paid" | "failed";
    providerRef?: string;
  }>;

  disburse(input: {
    payoutId: string;
    amount: number;
    tutorBkashNumber: string;
  }): Promise<{
    status: "pending" | "paid" | "failed";
    providerRef?: string;
  }>;
}

const manualProvider: PaymentProvider = {
  id: "manual",

  async createCharge(input) {
    const number = getPlatformBkashNumber();
    if (!number) {
      // Never invent a destination number. The UI shows an honest
      // "instructions aren't configured" state and disables submission.
      return {};
    }

    return {
      providerRef: input.reference,
      instructions: `Send ৳${input.amount} to ${number} using bKash Send Money and use ${input.reference} as the reference.`,
    };
  },

  async verifyCharge(input) {
    // A human matches the sender number, transaction ID, and amount against
    // the bKash statement. The admin confirm action is authoritative.
    return {
      status: "pending",
      providerTrxId: input.providerRef,
    };
  },

  async refund() {
    return { status: "pending" };
  },

  async disburse() {
    return { status: "pending" };
  },
};

export function getPaymentProvider(): PaymentProvider {
  const name = getPaymentProviderName();
  if (name === "manual") return manualProvider;

  throw new Error(
    "PAYMENT_PROVIDER=bkash is not available yet. Use manual until M11.",
  );
}

export type ManualPaymentInstructions = {
  configured: boolean;
  number: string | null;
  amount: number;
  reference: string;
  steps: string[];
};

export function getManualPaymentInstructions(input: {
  amount: number;
  reference: string;
}): ManualPaymentInstructions {
  const number = getPlatformBkashNumber();

  if (!number) {
    return {
      configured: false,
      number: null,
      amount: input.amount,
      reference: input.reference,
      steps: [],
    };
  }

  return {
    configured: true,
    number,
    amount: input.amount,
    reference: input.reference,
    steps: [
      "Open bKash and choose Send Money (not Payment).",
      `Send exactly ৳${input.amount} to ${number}.`,
      `If bKash asks for a reference, use your booking code ${input.reference}.`,
      "Come back here and submit the sender number, transaction ID, and amount.",
    ],
  };
}
