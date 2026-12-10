"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HOLD_MINUTES } from "@/config/booking";
import { Button } from "@/components/kit";
import { postJson } from "@/lib/client-api";
import { formatTaka } from "@/lib/format";

export function JoinCohortButton({
  cohortId,
  seatPrice,
}: {
  cohortId: string;
  seatPrice: number;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleJoin() {
    setError(null);
    setSubmitting(true);
    const result = await postJson<{ booking: { id: string } }>(
      `/api/cohorts/${cohortId}/join`,
      {},
    );
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error.message);
      router.refresh();
      return;
    }

    router.push(`/bookings/${result.data.booking.id}`);
    router.refresh();
  }

  return (
    <div>
      <Button block size="lg" onClick={handleJoin} disabled={submitting}>
        {submitting ? "Holding your seat…" : `Take a seat · ${formatTaka(seatPrice)}`}
      </Button>
      <p className="mt-2 text-small text-muted">
        We hold the seat for {HOLD_MINUTES} minutes while you pay with bKash.
        Nothing is charged until you send the payment.
      </p>
      {error ? (
        <p role="alert" className="error-box mt-3">
          {error}
        </p>
      ) : null}
    </div>
  );
}
