"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

export function AdminSettingsForm({
  maxSeats,
  floor,
  ceiling,
}: {
  maxSeats: number;
  floor: number;
  ceiling: number;
}) {
  const router = useRouter();
  const [value, setValue] = useState(String(maxSeats));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    const result = await postJson<{ message: string }>("/api/admin/settings", {
      maxSeats: value,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.fields?.maxSeats ?? result.error.message);
      return;
    }
    setDone(result.data.message);
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-3" noValidate>
      <div>
        <label htmlFor="max-seats" className="label">
          Maximum seats per group class
        </label>
        <input
          id="max-seats"
          type="number"
          inputMode="numeric"
          className="field max-w-32"
          min={floor}
          max={ceiling}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <p className="mt-1 text-xs text-muted">
          Between {floor} and {ceiling}. Applies to classes published from now
          on; existing classes keep their seats.
        </p>
      </div>
      {error ? <p role="alert" className="error-box">{error}</p> : null}
      {done ? <p role="status" className="text-sm text-brand-dark">{done}</p> : null}
      <button type="submit" className="btn-primary min-h-10 px-4 py-2 text-sm" disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
