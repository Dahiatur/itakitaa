"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  strikeTypeLabels,
  strikeTypes,
  type StrikeTypeValue,
} from "@/config/reviews";
import { postJson } from "@/lib/client-api";

type ResolveResult = { message: string };

export function AdminFlagActions({
  flagId,
  heldItem,
}: {
  flagId: string;
  /** D068: "message" or "file" while it is hidden from the other side. */
  heldItem?: "message" | "file";
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [withStrike, setWithStrike] = useState(false);
  const [release, setRelease] = useState(false);
  const [strikeType, setStrikeType] = useState<StrikeTypeValue>("WARNING");
  const [strikeReason, setStrikeReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function resolve(status: "RESOLVED" | "DISMISSED") {
    setBusy(status);
    setError(null);
    setDone(null);

    const result = await postJson<ResolveResult>(
      `/api/admin/flags/${flagId}/resolve`,
      {
        status,
        resolutionNote: note,
        ...(heldItem && release ? { releaseHeld: true } : {}),
        ...(withStrike
          ? { strikeType, strikeReason }
          : {}),
      },
    );

    setBusy(null);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setDone(result.data.message);
    router.refresh();
  }

  return (
    <div className="mt-3 rounded-xl border border-line bg-cream/40 p-3">
      <label className="text-xs font-semibold text-muted">
        Review note (admin only)
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="What did you check, and what did you decide?"
          className="input mt-1 w-full"
        />
      </label>

      {heldItem ? (
        <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
          <input
            type="checkbox"
            checked={release}
            onChange={(event) => setRelease(event.target.checked)}
            className="mt-0.5"
          />
          <span>
            {heldItem === "message"
              ? "Deliver this message to the other person. Leave unticked to keep it held; the sender is never told either way."
              : "Show this file to the students and email them. Leave unticked to keep it hidden; the tutor is never told either way."}
          </span>
        </label>
      ) : null}

      <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
        <input
          type="checkbox"
          checked={withStrike}
          onChange={(event) => setWithStrike(event.target.checked)}
          className="mt-0.5"
        />
        <span>
          Record a strike for the sender as well. A flag on its own never
          punishes anyone.
        </span>
      </label>

      {withStrike ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-[180px_1fr]">
          <label className="text-xs font-semibold text-muted">
            Strike type
            <select
              value={strikeType}
              onChange={(event) =>
                setStrikeType(event.target.value as StrikeTypeValue)
              }
              className="input mt-1 min-h-10 w-full"
            >
              {strikeTypes.map((type) => (
                <option key={type} value={type}>
                  {strikeTypeLabels[type]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted">
            Strike reason
            <input
              value={strikeReason}
              onChange={(event) => setStrikeReason(event.target.value)}
              maxLength={600}
              className="input mt-1 min-h-10 w-full"
              placeholder="Factual reason the account will see"
            />
          </label>
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm leading-6 text-danger">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="success-box mt-3">{done}</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => resolve("RESOLVED")}
            disabled={
              busy !== null ||
              note.trim().length < 10 ||
              (withStrike && strikeReason.trim().length < 10)
            }
            className="btn-primary min-h-9 px-3 py-1.5 text-sm"
          >
            {busy === "RESOLVED" ? "Resolving…" : "Resolve flag"}
          </button>
          <button
            type="button"
            onClick={() => resolve("DISMISSED")}
            disabled={
              busy !== null ||
              note.trim().length < 10 ||
              (withStrike && strikeReason.trim().length < 10)
            }
            className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
          >
            {busy === "DISMISSED" ? "Dismissing…" : "Dismiss"}
          </button>
        </div>
      )}
    </div>
  );
}
