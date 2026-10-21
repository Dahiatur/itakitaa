"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

type CancelResponse = {
  bookingId: string;
  status: string;
  amounts: {
    refundAmount: number;
    goodwill: number;
    tutorCompensation: number;
    platformRetained: number;
  };
};

export function CancelConfirmedBooking(props: {
  bookingId: string;
  ruleLabel: string;
  refundAmount: number;
  goodwill: number;
  tutorCompensation: number;
  platformRetained: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const totalRefund = props.refundAmount + props.goodwill;

  async function cancel() {
    const confirmed = globalThis.confirm(
      `Cancel this confirmed session?\n\nYou'll get ৳${totalRefund} back (${props.ruleLabel}). The tutor receives ৳${props.tutorCompensation} compensation and itakitaa keeps ৳${props.platformRetained}.\n\nThis can't be undone.`,
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    const result = await postJson<CancelResponse>(
      `/api/bookings/${props.bookingId}/cancel-confirmed`,
      {},
    );
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      router.refresh();
      return;
    }

    router.refresh();
  }

  return (
    <div>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Your refund</dt>
          <dd className="font-semibold">৳{props.refundAmount}</dd>
        </div>
        {props.goodwill > 0 ? (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Goodwill</dt>
            <dd className="font-semibold">৳{props.goodwill}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Tutor compensation</dt>
          <dd className="font-medium">৳{props.tutorCompensation}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">itakitaa keeps</dt>
          <dd className="font-medium">৳{props.platformRetained}</dd>
        </div>
      </dl>

      <p className="mt-3 rounded-xl border border-line bg-cream px-3 py-2 text-xs leading-5 text-muted">
        {props.ruleLabel}. Refunds are sent to your bKash number by our team,
        usually within one working day.
      </p>

      {error ? (
        <p className="error-box mt-3" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        className="btn-secondary mt-3 w-full text-danger hover:bg-danger-soft"
        onClick={() => void cancel()}
        disabled={busy}
      >
        {busy ? "Cancelling…" : `Cancel and request ৳${totalRefund} back`}
      </button>
    </div>
  );
}
