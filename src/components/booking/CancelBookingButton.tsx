"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (
      !globalThis.confirm(
        "Cancel this booking and release the time? Nothing has been charged.",
      )
    ) {
      return;
    }

    setError(null);
    setBusy(true);
    const result = await postJson<{ booking: { id: string } }>(
      `/api/bookings/${bookingId}/cancel`,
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
      <button
        type="button"
        className="btn-secondary min-h-10 px-3 py-2 text-sm text-danger hover:bg-danger-soft"
        onClick={cancel}
        disabled={busy}
      >
        {busy ? "Cancelling…" : "Cancel this hold"}
      </button>
      {error ? (
        <p className="error-box mt-2" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
